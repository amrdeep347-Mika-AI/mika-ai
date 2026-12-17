# Mika AI — Complete Product & Engineering Audit

**Audit Date:** 2026-12-17  
**Repository:** `d:\mika-ai` (HEAD `904b5a7`)  
**Live Production URL:** `https://mika-ai-boy3.vercel.app/`

---

## 1. Executive Summary

Mika AI already has a strong production foundation: full CBSE/NCERT Classes 1–12 hierarchy in Supabase, stage-adaptive AI lesson generation with structured fallback, a 3D & studio-portrait Professor Mika teacher with synchronized progressive whiteboard drawing, seamless English/Hindi/Hinglish switching, an RLS-enforced student dashboard command center, and strict Phase 2 security controls.

However, deep code and UX auditing uncovered **high-impact educational and interaction gaps** that currently limit Mika from feeling like a truly adaptive personal teacher:
1. **Stateless Ask Mika (`/api/chat`)** ignores current lesson step, whiteboard content, conversation history, and previously attempted explanations—and blocks free-demo learners with `401`.
2. **Shallow Quiz Wrong-Answer Feedback (`FuturisticQuizPanel.tsx`)** only reveals the correct option without explaining *why* or surfacing NCERT misconceptions (`lesson.commonMistakes`), and captures no confidence signal.
3. **No Mistakes Review Deck or Expanding-Interval Spaced Repetition**—missed questions disappear after finishing a topic, and spaced revision only checks a single flat `> 7 days` window.
4. **Accessibility & Code Hygiene Gaps**—`Navbar.tsx` uses `<h1>` for the navbar brand logo; classroom lacks keyboard navigation shortcuts and `aria-live` feedback announcements; legacy unused classroom files (`0`-byte stubs under `src/components/classroom/ProfessorMika/`, `LessonHeader.tsx`, `TeachingStep.tsx`) remain in the repo.

---

## 2. Area-by-Area Evaluation

| Area | Status | Verified Strengths | Verified Weaknesses / Gaps |
|---|---|---|---|
| **Homepage** (`app/page.tsx`, `src/components/home/*`) | Good | Clean dark futuristic branding, clear CTAs (`/try-mika`, `/login`, `/boards`), responsive layout verified in headless Chrome (`0` overflow). | `src/components/home/Navbar.tsx:80` uses `<h1>Mika AI</h1>` inside the nav bar, creating duplicate/misplaced `<h1>` semantics across pages. |
| **Try Mika / Free Preview** (`app/try-mika/page.tsx`) | Strong (recently fixed) | All CBSE Classes 1–12 now load dynamically from Supabase (`904b5a7`), 3-free-topic HMAC signed demo cookie enforced cleanly. | Inside the 3 free lessons, clicking **Ask Mika** or **Explain Simpler** fails with `401` (`"Sign in to ask Professor Mika live follow-up questions."`) because `/api/chat` rejects demo sessions. |
| **Onboarding** (`app/onboarding/page.tsx`) | Good | Dynamically queries live classes, saves `student_profiles` via RLS, remembers language preference. | Could benefit later from an optional 2-minute baseline diagnostic per class. |
| **Student Dashboard** (`app/dashboard/page.tsx`, `src/components/dashboard/*`) | Strong | SSR-authenticated, RLS-scoped (`student_id = user.id`), real KPI cards, 7-day & 28-day charts, live Class 1–12 curriculum explorer, zero fabricated stats, verified at `375px`–`1440px`. | Spaced revision in `src/lib/dashboard/analytics.ts` uses only one flat `> 7d` threshold; no **Memory Strength** scoring, no expanding review schedule (`1d→3d→7d→14d→30d`), and no **Mistakes Review Bank** in `Practice & Tests`. |
| **Curriculum & Navigation** (`app/boards/...`) | Strong | Complete verified CBSE Classes 1–12 hierarchy in Supabase, natural subtopic ordering, Hindi subject labels, Senior Secondary electives. | Catalog/DB sync works cleanly; cross-chapter prerequisite links are static text (`prerequisites[]`) rather than clickable links. |
| **AI Lesson Generation** (`src/lib/ai/prompts/lesson.ts`, `app/api/lesson/route.ts`) | Strong | 13-point stage-adaptive pedagogical arc (Foundational → Senior Secondary), Zod schema validation, Gemini multi-model fallback, curriculum-grounded deterministic fallback, active-row caching. | Prompts generate rich `commonMistakes` and `practice` items, yet `FuturisticQuizPanel` does not leverage `commonMistakes` during wrong-answer review. |
| **Mika 3D Teacher & Studio Rig** (`src/avatar/*`) | Strong | Switchable 3D GLB teacher + studio portrait rig, viseme lip-sync, 15 contextual teaching poses, WebGL fallback. | Classroom container `app/boards/.../chapters/[chapterSlug]/page.tsx` is ~4,550 lines monolithic—should be decomposed incrementally in future refactoring without breaking working state. |
| **Interactive Teaching Board** (`IntelligentTeachingBoard.tsx`, `InteractiveLearningCanvas.tsx`) | Strong | Progressive drawing synchronized with speech words, interactive math/science simulations, replay & speed controls (`0.75x`, `1x`, `1.25x`). | Ask Mika responses return `boardInstruction` / `drawing`, yet the classroom page (`sendAskMikaPrompt`) only reads `data.answer` and ignores visual hints/micro-checks returned by `/api/chat`. |
| **Voice & Language Switching** (`app/api/lesson/translate/route.ts`, `src/lib/speech/speak.ts`) | Strong | Seamless English / Hindi / Hinglish translation preserving exact step index and structure, browser TTS + word boundary sync. | Works reliably; slow-mode toggle exists (`0.76x`). |
| **Student Interaction / Ask Mika** (`FuturisticAskMika.tsx`, `app/api/chat/route.ts`) | **Weak (P0 Gap)** | One-tap quick prompts exist, voice reads Mika's reply aloud. | **Critical:** `/api/chat` is stateless—receives no active step speech, no board content, no chat history, no strategy rotation, and no misconception context; returns generic `"Let's continue our lesson!"` on Gemini error; returns `401` in free demo mode. |
| **Quizzes & Assessments** (`FuturisticQuizPanel.tsx`, `WorkedExamplesAndPractice.tsx`) | **Moderate (P0 Gap)** | Step-by-step worked examples, progressive hints in `PracticeLab`, multi-question `FuturisticQuizPanel` with retry and progress save. | Wrong quiz answers show zero conceptual explanation (`"Great effort! The right answer is X"`), no "Explain My Answer" trigger, no confidence check, and missed questions are discarded on exit. |
| **Progress Tracking & Personalisation** (`app/api/progress/route.ts`, `src/lib/dashboard/learningTracker.ts`) | Good | Deduplicated best-score updates, XP/coins, streak & best-streak, per-user device checkpoints (`?resumeStep=`) and active study timer. | Lacks mastery tier nuance (`Mastered` vs `Needs Review` vs `Due for Revision`) and does not persist missed questions for active recall review. |
| **Authentication & Security** (`proxy.ts`, `src/lib/supabase/server.ts`, `tests/security.test.ts`) | Excellent | SSR cookie + Bearer JWT isolation verified, RLS enabled across tables, HMAC signed demo sessions, Zod strict schemas, per-user/IP rate limits, `BILLING_ENABLED=false`, 12/12 automated test suites passing. | Maintain strict parity whenever extending `/api/chat` to signed demo sessions (must still require signed cookie + topicKey match + strict IP rate limit). |
| **Mobile & Accessibility** | Good (Minor Gaps) | Zero horizontal overflow verified on `375px` and `768px` across homepage, login, dashboard, classroom. | Duplicate `<h1>` in `Navbar.tsx`, missing `aria-live` on Mika feedback banners, no keyboard shortcuts for stepping/pausing lessons. |
| **Codebase Hygiene** | Moderate | Strict TypeScript (`0` errors) and ESLint (`0` errors/warnings). | Unused legacy files (`src/components/classroom/ProfessorMika/*` 0-byte files, `MikaClassroom.tsx`, `app/api/classroom-chat/route.ts`, `src/lib/ai/prompts/explain.ts`) exist alongside the active futuristic classroom. |

---

## 3. Verified Non-Negotiable Preservation List
The following working systems must be preserved intact during all improvements:
- All 12 existing automated test suites (`tests/*.test.ts`).
- Supabase schema & RLS policies (zero production SQL writes or migrations).
- `BILLING_ENABLED=false` and zero paid third-party API additions.
- Existing 3D/Studio avatar switching, bilingual seamless translation, `/try-mika` Classes 1–12 preview, and `/dashboard` SSR redirect protection.
