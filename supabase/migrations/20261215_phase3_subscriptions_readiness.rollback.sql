-- ============================================================================
-- MIKA AI — PHASE 3 SUBSCRIPTIONS READINESS ROLLBACK
-- Aborts safely if billing rows exist unless explicitly cleared first.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  sub_count bigint := 0;
  evt_count bigint := 0;
BEGIN
  IF to_regclass('public.subscriptions') IS NOT NULL THEN
    SELECT COUNT(*) INTO sub_count FROM public.subscriptions;
  END IF;
  IF to_regclass('public.billing_events') IS NOT NULL THEN
    SELECT COUNT(*) INTO evt_count FROM public.billing_events;
  END IF;

  IF sub_count > 0 OR evt_count > 0 THEN
    RAISE EXCEPTION 'Refusing to drop populated billing tables (subscriptions: %, billing_events: %)', sub_count, evt_count;
  END IF;
END $$;

DROP POLICY IF EXISTS "subscriptions_select_own" ON public.subscriptions;
DROP INDEX IF EXISTS public.idx_billing_events_user_id;
DROP INDEX IF EXISTS public.idx_subscriptions_user_id;
DROP TABLE IF EXISTS public.billing_events;
DROP TABLE IF EXISTS public.subscriptions;

COMMIT;
