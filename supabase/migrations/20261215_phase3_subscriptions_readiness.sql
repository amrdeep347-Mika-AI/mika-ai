-- ============================================================================
-- MIKA AI — PHASE 3 SUBSCRIPTIONS & BILLING READINESS SCHEMA (APPROVAL-GATED)
-- Do NOT execute on production without explicit owner approval to introduce billing.
-- SAFE & NON-DESTRUCTIVE:
--   - Creates isolated subscriptions & billing_events tables only.
--   - Uses strict least-privilege ACLs (no TRUNCATE, no anon writes).
--   - Enforces (select auth.uid()) = user_id RLS read ownership; writes restricted
--     strictly to service_role (verified server webhooks only).
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_tier text NOT NULL DEFAULT 'free'
    CHECK (plan_tier IN ('free', 'student_premium', 'family', 'school')),
  status text NOT NULL DEFAULT 'inactive'
    CHECK (status IN ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  provider text CHECK (provider IN ('stripe', 'razorpay') OR provider IS NULL),
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.billing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('stripe', 'razorpay')),
  provider_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id
  ON public.subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_billing_events_user_id
  ON public.billing_events (user_id);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.subscriptions, public.billing_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON public.subscriptions, public.billing_events TO service_role;
  END IF;
END $$;

DROP POLICY IF EXISTS "subscriptions_select_own" ON public.subscriptions;
CREATE POLICY "subscriptions_select_own"
  ON public.subscriptions
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Note: billing_events intentionally has zero anon/authenticated policies (service_role only).

COMMIT;
