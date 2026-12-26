-- ============================================================================
-- MIKA AI — WAVE 5 EVIDENCE TRUST BOUNDARY & RLS HARDENING (AUDIT-02 & AUDIT-11)
-- Prepared locally for isolated PostgreSQL 17 validation.
-- DO NOT APPLY TO PRODUCTION WITHOUT EXPLICIT OWNER AUTHORIZATION.
--
-- PURPOSE:
--   1. Close the RLS INSERT vulnerability (`AUDIT-11`) on `public.student_learning_events`:
--      prevent authenticated PostgREST clients from inserting rows carrying:
--        - `metadata->>'evidenceOrigin' = 'server_verified'`
--        - `client_event_id LIKE 'srv-%'`
--        - reserved server attestation keys (`serverAttestation`, `serverEvidence`,
--          `strategyEnvelope`, `memoryControl`)
--        - future timestamps (`occurred_at > now() + interval '5 minutes'`)
--   2. Preserve `student_learning_events_delete_own` preventing authenticated
--      clients from deleting `server_verified` rows.
--   3. Add a dedicated partial B-tree index over `server_verified` rows so
--      trusted evidence, strategy effectiveness, and teacher memory queries
--      never scan or get evicted by client telemetry rows (`AUDIT-02`).
--   4. Preserve 100% of legitimate Wave 4 client telemetry INSERT/SELECT/DELETE
--      behavior and all existing student rows (strictly additive & idempotent).
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.student_learning_events') IS NULL THEN
    RAISE EXCEPTION 'Required table public.student_learning_events is missing. Apply 20261222_wave4_learning_journey.sql first.';
  END IF;
END $$;

-- 1. Harden INSERT policy for `authenticated` so direct PostgREST clients can ONLY
--    write client telemetry within a valid clock-skew window (<= now + 5 minutes).
--    Genuine `server_verified` rows are written server-side via `service_role`.
DROP POLICY IF EXISTS student_learning_events_insert_own ON public.student_learning_events;
CREATE POLICY student_learning_events_insert_own
  ON public.student_learning_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = student_id
    AND COALESCE(metadata->>'evidenceOrigin', 'client_telemetry') <> 'server_verified'
    AND COALESCE(client_event_id, '') NOT LIKE 'srv-%'
    AND NOT (COALESCE(metadata, '{}'::jsonb) ? 'serverAttestation')
    AND NOT (COALESCE(metadata, '{}'::jsonb) ? 'serverEvidence')
    AND NOT (COALESCE(metadata, '{}'::jsonb) ? 'strategyEnvelope')
    AND NOT (COALESCE(metadata, '{}'::jsonb) ? 'memoryControl')
    AND occurred_at <= (now() + interval '5 minutes')
  );

-- 2. Reaffirm DELETE policy preserving anti-DELETE protection on `server_verified` rows.
DROP POLICY IF EXISTS student_learning_events_delete_own ON public.student_learning_events;
CREATE POLICY student_learning_events_delete_own
  ON public.student_learning_events
  FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = student_id
    AND COALESCE(metadata->>'evidenceOrigin', '') <> 'server_verified'
    AND COALESCE(client_event_id, '') NOT LIKE 'srv-%'
  );

-- 3. Dedicated partial B-tree index for fast, eviction-proof server-verified reads.
CREATE INDEX IF NOT EXISTS idx_student_learning_events_server_verified
  ON public.student_learning_events (student_id, occurred_at DESC)
  WHERE (metadata->>'evidenceOrigin') = 'server_verified';

COMMIT;
