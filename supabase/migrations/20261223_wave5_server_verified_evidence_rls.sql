-- ============================================================================
-- MIKA AI — WAVE 5.1 W5-06 DEFENSE-IN-DEPTH RLS HARDENING (LOCAL ONLY)
-- Prepared locally for isolated PostgreSQL 17 validation. DO NOT APPLY TO
-- PRODUCTION WITHOUT EXPLICIT OWNER AUTHORIZATION.
--
-- PURPOSE:
--   Prevent an authenticated user from using direct PostgREST DELETE requests
--   to erase server-verified assessment evidence rows (`evidenceOrigin =
--   'server_verified'`) from `public.student_learning_events`, while preserving
--   all existing Wave 4 SELECT, INSERT, and client-telemetry DELETE behavior.
--
-- NOTE:
--   Application-layer W5-06 trust-boundary protection (HMAC-SHA256 cryptographic
--   attestation + server-issued assessment tokens + `/api/learning/events`
--   telemetry tagging + exclusion of unverified `student_progress` rows) works
--   immediately with ZERO database migration. This migration adds optional
--   DB-level anti-delete protection against direct PostgREST JWT DELETE calls.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.student_learning_events') IS NULL THEN
    RAISE EXCEPTION 'Required table public.student_learning_events is missing. Apply 20261222_wave4_learning_journey.sql first.';
  END IF;
END $$;

DROP POLICY IF EXISTS student_learning_events_delete_own ON public.student_learning_events;
CREATE POLICY student_learning_events_delete_own
  ON public.student_learning_events
  FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = student_id
    AND COALESCE(metadata->>'evidenceOrigin', '') <> 'server_verified'
  );

COMMIT;
