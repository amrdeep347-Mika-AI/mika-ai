# Mika AI — Remaining Owner Actions & Approvals Required

All autonomous engineering fixes, duplicate-XP prevention, headless Chrome (`1440px`/`768px`/`375px`) verification, live Gemini bilingual `/api/chat` + cache verification, and PGlite database validations are complete. Only actions requiring **owner authorization, credentials/dashboard configuration, legal sign-off, or spend** remain:

## 1. Resolve Backup Blocker First (Required Before Any Production SQL)
Because Supabase org `MIKA-AI` (`vyzfsozzfjcfsfovsnej`) is on **`tier_free`** (no scheduled snapshots or PITR) and PostgreSQL client tools + DB password are unavailable locally:
- **Option A (Recommended):** Upgrade `MIKA-AI` to **Supabase Pro ($25/mo)** and verify a daily snapshot + PITR is active under **Database → Backups**; **OR**
- **Option B (Free-Tier Manual Alternative):** Follow [MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md](file:///d:/mika-ai/MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md) to install PostgreSQL 17 client tools (`pg_dump`/`pg_restore`/`psql`), capture an offline custom dump using your Postgres DB password from **Supabase Dashboard → Connect**, and verify restore into an isolated test DB (`mika_restore_test`).

## 2. Production Database Approvals (Execute Strictly in Order After Backup Passes)
1. **Stage A — Phase 2B Least-Privilege Security Migration:** Approve & run [20261214_phase2_least_privilege_hardening.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.sql) and run queries `A1`–`A4` in [MIKA_CONTROLLED_EXECUTION_RUNBOOK.md](file:///d:/mika-ai/MIKA_CONTROLLED_EXECUTION_RUNBOOK.md).
2. **Stage B — Verified NCERT Classes 1–12 Curriculum Seed:** Approve & run [20261216_ncert_classes_1_to_12_curriculum.sql](file:///d:/mika-ai/supabase/seed/20261216_ncert_classes_1_to_12_curriculum.sql) (`57` verified subjects, `677` chapters, `698` topics, `0` overwrites/deletes, Class 1 *Math-Magic* & NEP 2023 *Joyful Mathematics* cleanly separated → verify `63` subjects, `689` chapters, `772` topics via `B1`–`B3`).
3. **Uncertain NCERT Prelims Follow-Up (Optional Future Seed):** Verify official NCERT prelims for `Class 7 English (Poorvi)` & `Class 5 Hindi (Veena)` Ch 4 before seeding them.
4. **Hold Billing Schema:** Keep `BILLING_ENABLED=false` and hold [20261215_phase3_subscriptions_readiness.sql](file:///d:/mika-ai/supabase/migrations/20261215_phase3_subscriptions_readiness.sql) until commercial payment launch approval.

## 3. Supabase Auth, SMTP, Google OAuth & Legal / Hosting Launch Steps
- Configure Site URL, Redirect URLs (`/auth/callback`, `/reset-password`), Leaked Password Protection, Custom SMTP, and Google OAuth (`https://ppytyvmaswvvhsxtpwqd.supabase.co/auth/v1/callback`) per [MIKA_AUTH_AND_CONFIG_GUIDE.md](file:///d:/mika-ai/MIKA_AUTH_AND_CONFIG_GUIDE.md), then verify email & OAuth login round-trips.
- Have legal counsel finalize [privacy/page.tsx](file:///d:/mika-ai/app/privacy/page.tsx), [terms/page.tsx](file:///d:/mika-ai/app/terms/page.tsx), and [refund-policy/page.tsx](file:///d:/mika-ai/app/refund-policy/page.tsx).
- Provision production hosting (`Vercel Pro` or `Railway`), custom domain DNS/SSL, production `.env` secrets ([`.env.example`](file:///d:/mika-ai/.env.example)), and `/api/health` uptime alerts per [MIKA_DEPLOYMENT_GUIDE.md](file:///d:/mika-ai/MIKA_DEPLOYMENT_GUIDE.md).
