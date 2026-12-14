# Mika AI — Technical Architecture

## 1. Platform Overview
Mika AI is built on **Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4)** paired with **Supabase (PostgreSQL 17.6 + Auth + PostgREST + SSR Cookies)** and **Google Gemini (`@google/genai`, `gemini-2.5-flash`)**.

## 2. Application Layers
- **Public & Marketing Routes (`app/`):**
  - `/` (Hero, FeatureStrip, ExperienceSection, Preview/Highlights/Plans/CTA, Footer)
  - `/features`, `/features/[slug]`, `/about`, `/contact`, `/help`, `/pricing`, `/privacy`, `/terms`, `/refund-policy`
  - `/try-mika` (3-topic Class 6 visitor demo wizard backed by signed HMAC cookie `/api/demo/session`)
  - `/sitemap.xml` (`app/sitemap.ts`) and `/robots.txt` (`app/robots.ts`)
- **Authentication & Onboarding:**
  - `/login` (`LoginCard`, email/password signup & login, forgot-password flow, Google OAuth button)
  - `/auth/callback` (`exchangeCodeForSession` with open-redirect guard)
  - `proxy.ts` (Next.js Middleware SSR session refresh + `/dashboard` & `/onboarding` protection + security headers)
  - `/onboarding` (persists board, class `1–12`, and teaching language `English`/`Hindi`/`Hinglish` to `student_profiles` + `localStorage`)
- **Student Dashboard (`app/dashboard/page.tsx`):**
  - Authenticated progress via `GET /api/progress`, profile via `getMyStudentProfile()`, subject breakdown, UTC consecutive daily streak (`computeLearningStreak`), milestone badges (`computeAchievements`), real uncompleted NCERT topic recommendations, and full history table.
- **Curriculum & Interactive Classroom:**
  - `/boards` -> `/boards/[boardSlug]` -> `/boards/[boardSlug]/classes/[classNumber]` -> `/subjects/[subjectSlug]` -> `/chapters/[chapterSlug]`
  - `compareNaturalTopicOrder()` sorts numbered topics (`1.1`..`2.11`) properly.
  - Classroom engine includes animated whiteboard steps, Mika 3D avatar, Web Speech API (`en-IN` / `hi-IN`), EN/HI/Hinglish switcher, interactive topic quiz + understanding check, Ask Mika follow-up panel (`/api/chat`), Prev/Next topic navigation, and automatic `POST /api/progress` persistence.

## 3. Data & Caching Architecture
- **Core Supabase Tables:** `boards`, `classes`, `subjects`, `chapters`, `topics`, `lessons`, `student_progress`, `student_profiles` (`_phase2_*_backup` snapshots preserved).
- **Normalized Lesson Cache (`src/lib/curriculum/normalize.ts`, `src/lib/db/lessons.ts`, `src/lib/cache/lessonCache.ts`):**
  - Handles capitalization, whitespace, and hyphen/slug variants (`whole-numbers` === `Whole Numbers`), reusing legacy canonical active rows before calling Gemini.
  - Supports multi-language caching (`[Hindi]`, `[Hinglish]`) without colliding with the active partial unique index `lessons_active_unique_curriculum_idx`.
  - In-flight request deduplication (`__mikaInFlightLessons`) and `23505` unique violation recovery prevent duplicate DB rows under concurrency.

## 4. AI Engine & Cost Control (`src/lib/ai/`)
- Shared server runner (`src/lib/ai/provider.ts`) enforces server-only execution, `gemini-2.5-flash` model usage, strict timeouts (`20s–30s`), single retry backoff, Zod schema validation, and non-sensitive token/cache-hit telemetry exposed safely via `/api/health`.
- Services: `lessonGenerator.ts`, `explanationGenerator.ts`, `quizGenerator.ts`, `homeworkGenerator.ts`.
- Routes: `/api/lesson`, `/api/chat`, `/api/classroom-chat`, `/api/quiz`, `/api/homework`, `/api/speech`, `/api/progress`, `/api/demo/session`, `/api/health`.

## 5. Billing Readiness (`src/lib/billing/` & Phase 3 Migration)
- Planned tiers (`Free Starter`, `Student Premium`, `Family`, `School`), entitlement resolver (`BILLING_ENABLED = false`), constant-time HMAC webhook verifier (`verifyHmacWebhookSignature`), and approval-gated `20261215_phase3_subscriptions_readiness.sql` schema prepared without active payment charges.
