-- ============================================================================
-- ROLLBACK: 20261226_wave5_distributed_rate_limiting.sql (AUDIT-10)
-- Cleanly removes distributed rate-limiting RPC and table without affecting
-- any student, curriculum, or learning event tables.
-- ============================================================================

REVOKE ALL ON FUNCTION public.check_distributed_rate_limit(TEXT, INTEGER, INTEGER) FROM service_role;
DROP FUNCTION IF EXISTS public.check_distributed_rate_limit(TEXT, INTEGER, INTEGER);
DROP INDEX IF EXISTS public.idx_api_rate_limits_updated_at;
DROP TABLE IF EXISTS public.api_rate_limits;
