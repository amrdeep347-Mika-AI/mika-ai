# Mika AI — Prioritized Product Improvement Roadmap

**Last Updated:** 2026-12-17  
**Guiding Rule:** Every roadmap item must deliver measurable student benefit, preserve all working functionality, introduce zero paid APIs, keep `BILLING_ENABLED=false`, and require zero destructive production DB changes.

---

## Wave 1 — Executing Now (P0 & High-Impact P1)

| ID | Initiative | Priority | Target Files | Verification Criteria |
|---|---|---|---|---|
| **IMP-01** | **5-Strategy Adaptive Re-Explanation Engine & Lesson-Aware Ask Mika** (`visual_analogy → number_line_or_diagram → real_life_story → simpler_breakdown → guided_check`) + conversation memory + curriculum-grounded offline fallback + signed demo-session authorization on `/api/chat` | **P0** | `src/lib/ai/adaptiveTutor.ts`, `app/api/chat/route.ts`, `src/components/classroom/futuristic/FuturisticAskMika.tsx`, `app/boards/.../chapters/[chapterSlug]/page.tsx` | Unit/API tests verify strategy escalation, lesson/history injection, deterministic fallback, signed demo `200` vs unauth `401`; live classroom UI shows active strategy badge & one-tap `"Try Another Way"`. |
| **IMP-02** | **Diagnostic Quiz Review, "Explain Why I Missed This", Confidence Calibration & Common Mistakes Surface** | **P0** | `src/components/classroom/futuristic/FuturisticQuizPanel.tsx`, `app/boards/.../chapters/[chapterSlug]/page.tsx` | Missed quiz & in-step Quick Check questions offer 1-tap Mika misconception diagnosis; confidence check (`Unsure / Somewhat Sure / Confident`) detects high-confidence misses; NCERT `commonMistakes` display automatically when score `< 100%`. |
| **IMP-03** | **Spaced Repetition Engine (`1d → 3d → 7d → 14d → 30d`), Memory Strength (`0–100%`), Mastery Tiers & Persistent Mistakes Review Deck** | **P1** | `src/lib/dashboard/spacedRepetition.ts`, `src/lib/dashboard/learningTracker.ts`, `src/lib/dashboard/analytics.ts`, `src/components/dashboard/PracticeAndTestsSection.tsx`, `src/components/dashboard/CurriculumExplorerSection.tsx`, `src/components/dashboard/DashboardCommandCenter.tsx` | Deterministic tests validate interval expansion, memory decay, mastery tier labels (`Mastered / Familiar / Needs Review / Due`), and interactive mistake re-testing & clearing; zero fabricated numbers on 0-progress accounts. |
| **IMP-04** | **Semantic Accessibility & Classroom Keyboard Ergonomics** | **P1** | `src/components/home/Navbar.tsx`, `app/boards/.../chapters/[chapterSlug]/page.tsx`, `src/components/classroom/futuristic/FuturisticHudBar.tsx` | Single semantic `<h1>` on homepage (navbar logo converted from `<h1>` to `<span>`), `aria-live="polite"` on Mika banners, safe keyboard shortcuts (`Alt+←` / `Alt+→` / `Alt+P`) ignored while typing in inputs. |

---

## Wave 2 — Next Engineering Sprint (P2)

- **IMP-05: Expanded Interactive STEM Manipulatives** — Add reusable board sandboxes for number lines (Classes 1–7), algebraic balance equations (Classes 6–10), ray optics & circuits (Classes 10 & 12), and chemical equation balancing.
- **IMP-06: Clickable Prerequisite Routing** — Connect `prerequisites[]` metadata to actual lower-class/earlier-chapter URLs when quiz accuracy `< 60%`.
- **IMP-07: Classroom Monolith Decomposition & Dead-File Cleanup** — Extract `useClassroomSpeech`, `useLessonLoader`, and `useQuizProgress` hooks from the 4,550-line chapter page and remove verified 0-byte legacy stubs after sign-off.

---

## Wave 3 — Future Owner-Approved Enhancements (P3)

- **IMP-08: Cross-Device Sync Migration (`student_review_state` & `student_mistake_bank`)** — Optional Supabase RLS migration syncing spaced review intervals, mistake bank, and study duration across mobile and desktop devices (requires owner approval before executing any production SQL).
- **IMP-09: Weekly Parent/Student Study Digest & Board Exam Countdown Planner** — Class 10 & 12 CBSE exam syllabus pacing tool built from real mastery data.
