-- ============================================================================
-- ROLLBACK: 20261223_wave5_server_verified_evidence_rls.sql
-- Restores the original Wave 4 `student_learning_events_delete_own` policy.
-- ============================================================================

BEGIN;

DROP POLICY IF EXISTS student_learning_events_delete_own ON public.student_learning_events;
CREATE POLICY student_learning_events_delete_own
  ON public.student_learning_events
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = student_id);

COMMIT;
