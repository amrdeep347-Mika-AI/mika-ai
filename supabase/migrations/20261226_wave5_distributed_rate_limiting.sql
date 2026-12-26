-- ============================================================================
-- MIKA AI — WAVE 5 REMEDIATION (AUDIT-10): DISTRIBUTED RATE LIMITING
-- Local Migration SQL — NOT YET APPLIED TO PRODUCTION
-- ============================================================================
-- Zero-cost ($0/month) distributed rate-limit store backed by existing
-- Supabase PostgreSQL via a single atomic `SECURITY DEFINER` RPC executable
-- strictly by `service_role`.
--
-- Security Properties:
-- 1. RLS enabled on `public.api_rate_limits`; zero grants to PUBLIC/anon/authenticated.
-- 2. `check_distributed_rate_limit` locks `search_path = public, pg_temp`, uses
--    an atomic `INSERT ... ON CONFLICT DO UPDATE` window reset/increment so
--    concurrent Vercel serverless instances enforce shared limits accurately.
-- 3. `EXECUTE` privilege revoked from PUBLIC, anon, authenticated; granted ONLY
--    to `service_role`.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key TEXT PRIMARY KEY CHECK (char_length(bucket_key) BETWEEN 3 AND 240),
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  hit_count INTEGER NOT NULL DEFAULT 1 CHECK (hit_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_updated_at
  ON public.api_rate_limits (updated_at);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.api_rate_limits FROM PUBLIC;
REVOKE ALL ON TABLE public.api_rate_limits FROM anon;
REVOKE ALL ON TABLE public.api_rate_limits FROM authenticated;
GRANT ALL ON TABLE public.api_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.check_distributed_rate_limit(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining INTEGER,
  reset_at TIMESTAMPTZ,
  current_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := clock_timestamp();
  v_window INTERVAL;
  v_safe_limit INTEGER;
  v_window_start TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  IF p_bucket_key IS NULL OR char_length(trim(p_bucket_key)) < 3 OR char_length(p_bucket_key) > 240 THEN
    RAISE EXCEPTION 'Invalid rate limit bucket key' USING ERRCODE = '22023';
  END IF;

  v_safe_limit := GREATEST(1, LEAST(COALESCE(p_limit, 1), 100000));
  v_window := make_interval(secs => GREATEST(1, LEAST(COALESCE(p_window_seconds, 60), 86400)));

  INSERT INTO public.api_rate_limits (bucket_key, window_start, hit_count, updated_at)
  VALUES (p_bucket_key, v_now, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
    SET
      window_start = CASE
        WHEN public.api_rate_limits.window_start + v_window <= v_now THEN v_now
        ELSE public.api_rate_limits.window_start
      END,
      hit_count = CASE
        WHEN public.api_rate_limits.window_start + v_window <= v_now THEN 1
        WHEN public.api_rate_limits.hit_count < v_safe_limit THEN public.api_rate_limits.hit_count + 1
        ELSE public.api_rate_limits.hit_count + 1
      END,
      updated_at = v_now
  RETURNING
    public.api_rate_limits.window_start,
    public.api_rate_limits.hit_count
  INTO v_window_start, v_count;

  -- Lightweight opportunistic cleanup of expired buckets (~1 in 200 calls or when old)
  DELETE FROM public.api_rate_limits
  WHERE bucket_key <> p_bucket_key
    AND updated_at < v_now - INTERVAL '2 days';

  allowed := (v_count <= v_safe_limit);
  remaining := GREATEST(0, v_safe_limit - v_count);
  reset_at := v_window_start + v_window;
  current_count := v_count;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.check_distributed_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_distributed_rate_limit(TEXT, INTEGER, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.check_distributed_rate_limit(TEXT, INTEGER, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.check_distributed_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
