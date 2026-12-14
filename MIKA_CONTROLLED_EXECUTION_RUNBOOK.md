# Mika AI — Separate Controlled Production Execution & Verification Plans

> [!IMPORTANT]
> Execute these two stages **strictly one at a time**, completing backup checks ([MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md](file:///d:/mika-ai/MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md)) and Stage A post-migration verification **before** proceeding to Stage B. Neither stage modifies existing `lessons` JSON, deletes user data, activates payments (`BILLING_ENABLED` stays `false`), or deploys publicly.

---

## Stage A — Phase 2B Least-Privilege Security Migration

**Files:**
- **Forward:** [20261214_phase2_least_privilege_hardening.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.sql)
- **Rollback:** [20261214_phase2_least_privilege_hardening.rollback.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.rollback.sql)
- **Privilege Matrix Reference:** [MIKA_PHASE2B_SECURITY_APPROVAL_REPORT.md](file:///d:/mika-ai/MIKA_PHASE2B_SECURITY_APPROVAL_REPORT.md)

### 1. Stage A Pre-Execution Check (Read-Only)
1. Confirm prior migrations `20261213170031` and `20261213170300` are present and `MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md` Section 1 is complete.
2. Record exact baseline counts (`boards=1, classes=12, subjects=15, chapters=12, topics=74, lessons=42 [14 active, 28 archived], student_progress=1, student_profiles=0`).

### 2. Stage A Controlled Execution
- Paste and execute the full contents of [20261214_phase2_least_privilege_hardening.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.sql) inside **Supabase Dashboard → SQL Editor** (runs atomically inside `BEGIN; ... COMMIT;`).
- *Expected SQL Notice:* `NOTICE: Skipping pg_default_acl for role supabase_admin (executor postgres lacks membership)` — expected and non-fatal when running as Dashboard `postgres`.

### 3. Stage A Post-Migration SQL Verification (Read-Only)
Run in Supabase SQL Editor and confirm every assertion:

```sql
-- A1. Confirm NO anon or authenticated TRUNCATE/DML/DDL grants remain on curriculum or lessons tables
SELECT c.relname AS table_name,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
       string_agg(a.privilege_type, ', ' ORDER BY a.privilege_type) AS privileges
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r'::"char", c.relowner))) AS a
LEFT JOIN pg_roles r ON r.oid = a.grantee
WHERE n.nspname = 'public'
  AND c.relname IN ('boards','classes','subjects','chapters','topics','lessons','student_progress','student_profiles')
  AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated', 'service_role'))
GROUP BY c.relname, grantee
ORDER BY c.relname, grantee;
-- Expected:
--   boards..lessons -> anon: SELECT; authenticated: SELECT; service_role: full privileges (0 TRUNCATE/DML for anon/authenticated)
--   student_progress -> anon: absent; authenticated: DELETE, INSERT, SELECT, UPDATE; service_role: full
--   student_profiles -> anon: absent; authenticated: INSERT, SELECT, UPDATE; service_role: full

-- A2. Confirm function EXECUTE revoked from PUBLIC/anon/authenticated
SELECT p.proname,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE r.rolname END AS grantee,
       a.privilege_type
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f'::"char", p.proowner))) AS a
LEFT JOIN pg_roles r ON r.oid = a.grantee
WHERE n.nspname = 'public'
  AND p.proname IN ('handle_new_student_user', 'rls_auto_enable')
  AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated', 'service_role'))
ORDER BY 1, 2;

-- A3. Confirm (select auth.uid()) RLS policies & FK indexes
SELECT tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('student_progress', 'student_profiles')
ORDER BY tablename, policyname;

SELECT indexname FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN ('idx_classes_board_id', 'idx_lessons_canonical_lesson_id');

-- A4. Confirm zero unintended data mutations
SELECT COUNT(*) AS lessons_total, COUNT(*) FILTER (WHERE is_active) AS lessons_active FROM public.lessons;
```

### 4. Stage A Rollback Trigger (If Any Check Fails)
Run [20261214_phase2_least_privilege_hardening.rollback.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.rollback.sql) in full (`BEGIN; ... COMMIT;`) and execute Section 3 checks in `MIKA_BACKUP_AND_RECOVERY_CHECKLIST.md`.

---

## Stage B — Verified NCERT Classes 1–12 Curriculum Seed

**Prerequisite:** Stage A verified cleanly.  
**Files:**
- **Forward:** [20261216_ncert_classes_1_to_12_curriculum.sql](file:///d:/mika-ai/supabase/seed/20261216_ncert_classes_1_to_12_curriculum.sql)
- **Rollback:** [20261216_ncert_classes_1_to_12_curriculum.rollback.sql](file:///d:/mika-ai/supabase/seed/20261216_ncert_classes_1_to_12_curriculum.rollback.sql)
- **Coverage Report:** [MIKA_NCERT_CURRICULUM_REPORT.md](file:///d:/mika-ai/MIKA_NCERT_CURRICULUM_REPORT.md)

### 1. Stage B Controlled Execution
- Execute [20261216_ncert_classes_1_to_12_curriculum.sql](file:///d:/mika-ai/supabase/seed/20261216_ncert_classes_1_to_12_curriculum.sql) inside **Supabase Dashboard → SQL Editor**.
- Strictly additive merge (`57` verified subjects, `677` chapters, `698` topics, zero `UPDATE`/`DELETE` statements, Class 1 NEP *Joyful Mathematics* separated cleanly into `mathematics-joyful-nep-2023` Ch `1..13` without touching legacy *Math-Magic* Ch `1..2` → expected post-merge production counts: `12` classes, `63` subjects, `689` chapters, `772` topics; `42` `lessons` untouched; `Class 7 Poorvi` excluded).

### 2. Stage B Post-Seed SQL Verification (Read-Only)
Run in Supabase SQL Editor:

```sql
-- B1. Confirm exact merged counts across Classes 1–12
SELECT
  (SELECT COUNT(*)::int FROM public.boards) AS boards,         -- Expected: 1
  (SELECT COUNT(*)::int FROM public.classes) AS classes,       -- Expected: 12
  (SELECT COUNT(*)::int FROM public.subjects) AS subjects,     -- Expected: 63 (15 baseline + 48 net-new; 9 existing shells matched untouched; C1 Joyful Math added cleanly as mathematics-joyful-nep-2023)
  (SELECT COUNT(*)::int FROM public.chapters) AS chapters,     -- Expected: 689
  (SELECT COUNT(*)::int FROM public.topics) AS topics,         -- Expected: 772
  (SELECT COUNT(*)::int FROM public.lessons) AS lessons_total, -- Expected: 42
  (SELECT COUNT(*)::int FROM public.lessons WHERE is_active) AS lessons_active; -- Expected: 14

-- B2. Class-by-class subject/chapter/topic audit
SELECT c.class_number,
       COUNT(DISTINCT s.id)::int AS subjects,
       COUNT(DISTINCT ch.id)::int AS chapters,
       COUNT(DISTINCT t.id)::int AS topics
FROM public.classes c
LEFT JOIN public.subjects s ON s.class_id = c.id
LEFT JOIN public.chapters ch ON ch.subject_id = s.id
LEFT JOIN public.topics t ON t.chapter_id = ch.id
GROUP BY c.class_number
ORDER BY c.class_number;

-- B3. Confirm UNVERIFIED Class 7 Poorvi was NOT seeded
SELECT c.class_number, s.name, s.slug
FROM public.subjects s
JOIN public.classes c ON c.id = s.class_id
WHERE c.class_number = 7 AND lower(s.name) LIKE '%english%';
-- Expected: 0 rows
```

### 3. Stage B Rollback Trigger (If Any Count or Layout Breaks)
Execute [20261216_ncert_classes_1_to_12_curriculum.rollback.sql](file:///d:/mika-ai/supabase/seed/20261216_ncert_classes_1_to_12_curriculum.rollback.sql) in full. It removes only deterministic `20261216` seed IDs and restores the exact `15` subjects, `12` chapters, and `74` topics pre-seed baseline.

---

## Stage C — Required Post-Migration Application Verification Tests

Run these exact checks against the built application (`npm run start`) after Stage A and again after Stage B:

1. **Automated Suite (No DB mutations left behind):**
   - `npx tsx tests/security.test.ts` (Zod, rate-limit, client bundle secret isolation)
   - `npx tsx tests/progress-auth.test.ts` (SSR cookie + Bearer PostgREST header isolation)
   - `npx tsx tests/lesson-cache.test.ts` (Case/slug normalization, Hindi/Hinglish keys)
   - `npx tsx tests/live-security.test.ts` (`401`/`413`/`403` demo enforcement, redirect guards)
   - Live E2E smoke script (`live_e2e_smoke.ts`) verifying:
     - **Authentication:** Unauthenticated `/dashboard` & `/onboarding` redirect (`307 → /login`); authenticated `@supabase/ssr` cookie session returns `200`; `on_auth_user_created_student_profile` trigger creates `student_profiles` on signup despite `PUBLIC/anon/authenticated` `EXECUTE` revocation.
     - **Admin Access & RLS Isolation:** `supabaseAdmin` (`service_role`) can write cached lessons; `anon` & User B receive `0` rows trying to read User A's `student_profiles` or `student_progress`; cross-student `POST /api/progress` spoofing returns only authenticated student ID.
     - **Student Progress:** Bearer JWT `POST /api/progress` persists quiz XP/score; SSR cookie `GET /api/progress` reads back persisted row.
     - **Lesson Cache & Bilingual Generation:** Title Case queries hit all `4` Class 1 *Shapes and Space* & Class 6 *Fractions / Whole Numbers / Patterns* canonical lessons without creating duplicate rows; bilingual Hindi `/api/speech` returns `200 { lang: "hi-IN" }`; authorized authenticated teacher Q&A/generation (`POST /api/lesson`, `/api/chat`, `/api/quiz`) succeeds on uncached Stage B topics without 23505 duplicates on immediate repeat calls.
     - **Curriculum Access:** After Stage B, `/boards/cbse/classes/1` through `/boards/cbse/classes/12` and dynamic `/onboarding` live class picker render all `12` classes and `57` seeded subjects with `200`.
     - **Billing Guardrails:** `/api/billing/subscription` returns `{ billingEnabled: false, effectiveTier: "free" }`; `/api/billing/webhook` returns `503`.
