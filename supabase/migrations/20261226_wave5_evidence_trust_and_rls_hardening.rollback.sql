-- ============================================================================
-- ROLLBACK: 20261226_wave5_evidence_trust_and_rls_hardening.sql
-- Restores the prior `20261223_wave5_server_verified_evidence_rls.sql` policy
-- state without deleting any rows from `public.student_learning_events`.
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS public.idx_student_learning_events_server_verified;

DROP POLICY IF EXISTS student_learning_events_insert_own ON public.student_learning_events;
CREATE POLICY student_learning_events_insert_own
  ON public.student_learning_events
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = student_id);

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
