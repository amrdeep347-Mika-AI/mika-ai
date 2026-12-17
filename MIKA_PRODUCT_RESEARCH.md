# Mika AI — Global EdTech Product Research Report

**Last Updated:** 2026-12-17  
**Research Scope:** Khan Academy (incl. Khanmigo), Duolingo, BYJU'S, Brilliant, Quizlet, Google LearnLM, Eedi, and Synthesis Tutor, grounded in cognitive/learning-science literature.

---

## 1. Platform-by-Platform Analysis

### 1.1 Khan Academy & Khanmigo
- **Student Experience & Mastery Learning:** Self-paced mastery progression where learners must demonstrate functional proficiency (typically 80%–100% on formative checks) across exercises, unit tests, and course challenges before moving ahead. When prerequisite gaps appear, learners are routed back to foundational skills.
  - Sources: [Khan Academy Mastery Learning](https://www.khanacademy.org/) | [Khanmigo Official Site](https://www.khanmigo.ai/)
- **Socratic AI Tutoring:** Khanmigo enforces a strict "no direct answer spoiling" rule—guiding learners through incremental hints, analogies, and probing questions to foster productive struggle.
- **Data-Driven Effectiveness Metrics:** Khan Academy tracks **response latency** and **next-item correctness** (whether a student independently solves the *next* problem after AI help) across millions of tutoring turns, refining Socratic guardrails iteratively.
- **Accessibility & Safety:** Strict PII exclusion in tutoring logs, text-leveling tools, and human-educator alignment.

### 1.2 Duolingo (Birdbrain, Half-Life Regression & Explain My Answer)
- **Personalization Engine (Birdbrain):** Continuously models both *learner ability* and *item difficulty* to generate exercises inside the learner's "Goldilocks zone" (neither trivially easy nor discouragingly hard).
  - Sources: [Duolingo Blog — Birdbrain & Learning Science](https://blog.duolingo.com/) | [Duolingo Research — Half-Life Regression](https://research.duolingo.com/)
- **Spaced Repetition (Half-Life Regression):** Models the Ebbinghaus forgetting curve per concept/word automatically, scheduling review right before predicted memory decay and extending review intervals after each successful recall.
- **Mistakes as Signals & Explain My Answer:** Incorrect attempts immediately re-enter the learner's review queue and practice hub. On-demand **"Explain My Answer"** breaks down *why* a student's specific wrong answer missed the rule—closing the loop between algorithmic drilling and conceptual understanding.
- **Engagement & Mobile UX:** Short, streak-anchored daily goals, instant micro-feedback, mobile-first tap targets, and frictionless review loops.

### 1.3 BYJU'S (Indian K-12 Visual Storytelling & Knowledge Graph)
- **Visual Storytelling:** Replaces rote textbook recitation with narrative-driven animations and real-world visualizations tailored to Indian K-12 students (CBSE, ICSE, State Boards, JEE/NEET foundation).
  - Sources: [BYJU'S Official Platform](https://byjus.com/)
- **Knowledge Graph & Adaptive Practice:** Maps micro-concepts and prerequisites so struggling learners receive targeted remedial exercises and visual walkthroughs instead of repeating identical explanations.
- **Localization & Accessibility:** Multi-language explanations, subtitles, and playback speed controls suited to India's bilingual/multilingual learners.

### 1.4 Brilliant.org (Interactive Problem-First Guided Discovery)
- **Active Learning Pedagogy:** Rejects passive video consumption in favor of interactive problem-solving and bite-sized guided discovery where students manipulate visual models and answer frequent micro-checks while building intuition.
  - Sources: [Brilliant Methodology](https://brilliant.org/about/) | [Brilliant Blog](https://brilliant.org/blog/) | [Brilliant for Educators](https://brilliant.org/educators/)
- **Multiple Representations:** Teaches mathematical and scientific principles from multiple angles (visual, spatial, algebraic) before formalizing definitions.

### 1.5 Quizlet (Learn Mode, Spaced Repetition & Memory Score)
- **Metacognitive Confidence Ratings:** Prompts learners to rate recall familiarity (*Repeat / Hard / Okay / Easy*), feeding directly into spaced repetition intervals rather than single-day cramming.
  - Sources: [Quizlet Official Help & Study Modes](https://quizlet.com/)
- **Memory Score & Retention Insights:** Surfaces longitudinal retention status across study sets so learners see what is fading, not just what they finished once.
- **Conversational AI Study (Q-Chat / Ask Quizlet):** Lets students switch between recall practice and conversational deep dives grounded in the exact study material.

### 1.6 Modern AI Tutoring Frontiers: Google LearnLM, Eedi & Synthesis Tutor
- **Google LearnLM:** Fine-tuned explicitly on learning science principles—managing **Cognitive Load Theory**, supporting **active construction of knowledge**, delivering **misconception-targeted formative feedback**, and promoting **metacognition**. Blind evaluations and randomized classroom trials (e.g., UK & Sierra Leone math tutoring evaluations) show pedagogically constrained tutoring significantly outperforms generic encyclopedic LLM chat.
  - Sources: [Google LearnLM Research & Technical Report (arXiv)](https://arxiv.org/) | [Google AI for Education](https://edu.google.com/)
- **Eedi (Diagnostic Questions & Constrained Misconception AI):** Engineers multiple-choice distractors around *specific named misconceptions* and triggers constrained Socratic AI tutoring specifically when a learner answers incorrectly—preventing cognitive offloading.
  - Sources: [Eedi Official Research](https://www.eedi.com/)
- **Synthesis Tutor (Multi-Sensory Adaptive Math):** Combines conversational dialogue with digital manipulatives, number lines, and non-judgmental pacing so learners grasp *why* concepts work across multiple representations.
  - Sources: [Synthesis Official Site](https://www.synthesis.com/)

---

## 2. Foundational Learning Science Evidence

| Principle | Key Evidence / Researchers | Core Implication for Mika AI |
|---|---|---|
| **Retrieval Practice / Testing Effect** | Roediger & Karpicke (2006) — [RetrievalPractice.org](https://www.retrievalpractice.org/) | Active recall during and after lessons beats passive re-reading for long-term retention. |
| **Spaced Repetition** | Ebbinghaus forgetting curve; Duolingo HLR; Leitner/SM-2 systems | Reviewing concepts across expanding intervals (`1d → 3d → 7d → 14d → 30d`) dramatically improves retention before exams. |
| **Multimedia Learning & Cognitive Load** | Richard Mayer (CTML); John Sweller (CLT) | Pairing concise spoken explanations with synchronized progressive visuals minimizes extraneous cognitive load and boosts schema formation. |
| **Mastery Learning & 2-Sigma Tutoring** | Benjamin Bloom (1984) | 1-to-1 adaptive tutoring + mastery checks yields ~2σ gains; scalable AI tutoring must detect confusion, adapt explanations, and verify understanding before moving on. |
| **Misconception-Targeted Feedback** | Eedi / Google DeepMind RCTs | Marking an answer "wrong" is weak; diagnosing *why* a student picked a wrong option and switching representation produces lasting conceptual repair. |
| **Metacognitive Calibration** | Confidence-weighted retrieval research; Quizlet familiarity ratings | Asking "How sure are you?" exposes high-confidence misconceptions (highest priority to fix) and lucky guesses (need quick re-test). |

---

## 3. Top 12 Transferable Product Ideas for Mika AI

1. **5-Strategy Adaptive Re-Explanation Ladder** *(LearnLM, Synthesis, Khanmigo)* — When a student clicks "I'm Confused" or misses a check, Mika switches representation (`Visual Analogy → Diagram/Number-Line → Real-Life Indian Story → Simpler Micro-Steps → Guided Check`) instead of repeating the same text.
2. **"Explain My Answer" on Every Quiz & Quick Check Mistake** *(Duolingo Max, Eedi)* — One-tap contextual breakdown explaining *why* the chosen option missed and *why* the right answer works, linked to NCERT `commonMistakes`.
3. **Lesson-Aware Conversational Memory in Ask Mika** *(Khanmigo, Q-Chat)* — Pass current teaching step, whiteboard content, recent dialogue turns, and previously attempted strategies into `/api/chat` so Mika teaches with continuity.
4. **Unlock Ask Mika During the 3 Free Demo Lessons** *(Product onboarding best practice)* — Allow signed HMAC demo sessions to ask Mika follow-up doubts (rate-limited), letting first-time learners experience Mika's real interactive tutoring before signup.
5. **Confidence-Weighted Quiz Checks** *(Quizlet, metacognition research)* — Optional 3-level confidence selector (`Unsure / Somewhat Sure / Confident`) to flag high-confidence misconceptions and fragile guesses.
6. **Persistent Mistakes Review Bank** *(Duolingo Mistakes Review, Quizlet Missed Terms)* — Capture missed quiz questions automatically into a dedicated review deck where students actively re-test mistakes until cleared.
7. **Expanding-Interval Spaced Repetition Queue & Memory Strength** *(Duolingo HLR, Quizlet Memory Score)* — Compute honest per-topic memory strength (`0–100%`) and next review dates (`1d → 3d → 7d → 14d → 30d`) from real progress timestamps and accuracy.
8. **Misconception Repair Cards Right Inside Quiz Review** *(Eedi)* — Automatically surface relevant `lesson.commonMistakes` directly when a student scores below 100% on a topic check.
9. **Worked Example Progressive Reveal + Self-Explanation Prompts** *(Brilliant, Sweller worked-example effect)* — Already partially built in `WorkedExamplesLab`; enhance with interactive prompts connecting worked solutions to practice.
10. **Mastery Levels Beyond Binary Completion** *(Khan Academy)* — Distinguish `Needs Review (<70%)`, `Practiced (70–89%)`, and `Mastered (90%+ & fresh memory)` rather than flat "Completed" ticks.
11. **Zero-Friction Keyboard & Accessibility Controls in Classroom** *(WCAG / Mayer coherence)* — Semantic heading hierarchy (`<h1>` reserved for page title, not navbar logo), `aria-live` feedback banners, and non-intrusive keyboard navigation.
12. **Next-Item Readiness Check After Confusion** *(Khan Academy next-item correctness)* — After Mika re-explains a confused concept, offer a 1-question micro-check so the student confirms the fog actually cleared.
