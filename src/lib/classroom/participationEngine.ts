import type { Lesson, TeachingStep } from "@/lib/ai/types";

export type ParticipationActivityKind =
  | "predict_result"
  | "complete_equation"
  | "identify_mistake"
  | "tap_match"
  | "choose_diagram";

export interface MatchPairItem {
  id: string;
  left: string;
  right: string;
}

export interface StudentParticipationActivity {
  id: string;
  kind: ParticipationActivityKind;
  badgeLabel: string;
  prompt: string;
  equationTemplate?: string;
  options?: string[];
  correctAnswer?: string;
  pairs?: MatchPairItem[];
  hint: string;
  feedbackCorrect: string;
  feedbackIncorrect: string;
  nextStepGuidance: {
    onCorrect: string;
    onIncorrect: string;
  };
}

function uniqueStrings(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = item.trim();
    if (!clean || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
  }
  return out;
}

function extractSimpleEquation(boardContent: string): {
  lhs: string;
  rhs: string;
  full: string;
} | null {
  const lines = boardContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.includes("=") && l.length <= 42);

  for (const line of lines) {
    const parts = line.split("=");
    if (parts.length !== 2) continue;
    const lhs = parts[0].trim();
    const rhs = parts[1].trim();
    if (lhs.length >= 1 && rhs.length >= 1 && rhs.length <= 24) {
      return { lhs, rhs, full: line };
    }
  }
  return null;
}

/**
 * Generates a curriculum-grounded interactive student participation challenge
 * for any teaching step without inventing out-of-syllabus claims.
 */
export function buildStepParticipationActivity(input: {
  lesson: Lesson;
  step: TeachingStep;
  stepIndex: number;
}): StudentParticipationActivity {
  const { lesson, step, stepIndex } = input;
  const baseId = `part-step-${stepIndex}`;

  // 1. Identify the Mistake (when NCERT common mistakes exist — rotate on steps 2, 5, ...)
  const mistakes = lesson.commonMistakes ?? [];
  if (mistakes.length > 0 && stepIndex % 3 === 2) {
    const m = mistakes[stepIndex % mistakes.length];
    const distractors = uniqueStrings([
      m.correctApproach,
      m.mistake,
      `Always ignore the rule in ${lesson.topic ?? lesson.title}`,
      `Guess without checking ${lesson.subject ?? "NCERT"} units`,
    ]);
    return {
      id: `${baseId}-mistake`,
      kind: "identify_mistake",
      badgeLabel: "Spot the NCERT Mistake",
      prompt: `A classmate wrote: "${m.mistake}". Which correction fixes this misconception?`,
      options: distractors.slice(0, 4),
      correctAnswer: m.correctApproach,
      hint: m.whyItIsWrong,
      feedbackCorrect: `Sharp catch! ${m.correctApproach}`,
      feedbackIncorrect: `Watch closely: ${m.whyItIsWrong} Correct idea: ${m.correctApproach}`,
      nextStepGuidance: {
        onCorrect: "You avoided a classic exam trap — ready for harder practice or the next step!",
        onIncorrect: "Let Mika compare the wrong rule vs the correct rule side-by-side before moving on.",
      },
    };
  }

  // 2. Tap / Drag & Match (when lesson has ≥ 2 structured explanations — rotate on step 3, 6, ...)
  const explanations = lesson.explanation ?? [];
  if (explanations.length >= 2 && stepIndex % 3 === 1 && stepIndex > 0) {
    const selected = explanations.slice(0, 3);
    const pairs: MatchPairItem[] = selected.map((exp, idx) => ({
      id: `pair-${idx}`,
      left: exp.title.slice(0, 46),
      right:
        exp.explanation.length > 78
          ? `${exp.explanation.slice(0, 75)}…`
          : exp.explanation,
    }));
    return {
      id: `${baseId}-match`,
      kind: "tap_match",
      badgeLabel: "Match Concepts",
      prompt: "Tap (or drag) each concept on the left to match its accurate meaning on the right.",
      pairs,
      hint: "Start with the term you recognize most clearly, then match the remaining pairs.",
      feedbackCorrect: "All concepts matched accurately! Your conceptual connections are solid.",
      feedbackIncorrect: "One pair doesn't match yet — check the board notes and try matching again!",
      nextStepGuidance: {
        onCorrect: "Great concept linking — continue directly to the Quick Check or next demonstration.",
        onIncorrect: "Review the key concept cards above or ask Mika for a quick analogy.",
      },
    };
  }

  // 3. Complete the Equation (when step boardContent has a crisp formula / equation)
  const eq = extractSimpleEquation(step.boardContent ?? "");
  if (eq && stepIndex % 2 === 1) {
    const numMatch = eq.rhs.match(/^-?\d+(?:\.\d+)?$/);
    const distractors = numMatch
      ? [
          String(Number(eq.rhs) + 1),
          String(Math.max(0, Number(eq.rhs) - 1)),
          String(Number(eq.rhs) * 2),
        ]
      : [
          `${eq.lhs} + 1`,
          "0 (always zero)",
          "Cannot be determined",
        ];
    const options = uniqueStrings([eq.rhs, ...distractors]).slice(0, 4);
    return {
      id: `${baseId}-equation`,
      kind: "complete_equation",
      badgeLabel: "Complete the Equation",
      prompt: `Fill in the missing right-hand side from Mika's board step:`,
      equationTemplate: `${eq.lhs} = [ ? ]`,
      options,
      correctAnswer: eq.rhs,
      hint: `Look closely at the relationship shown for ${step.title} on the board.`,
      feedbackCorrect: `Exact formula! ${eq.full}`,
      feedbackIncorrect: `Close! On the board, ${eq.lhs} equals ${eq.rhs}.`,
      nextStepGuidance: {
        onCorrect: "Formula verified — try testing it in the Interactive Simulation Lab or Quick Check.",
        onIncorrect: "Replay the board drawing once or ask Mika to walk through this formula step by step.",
      },
    };
  }

  // 4. Choose the Diagram / Visual Property (for geometry / visual steps on step 0 or even steps with shape/diagram words)
  const lowerAll = `${step.title} ${step.boardInstruction} ${step.boardContent}`.toLowerCase();
  if (
    stepIndex === 0 &&
    /angle|square|triangle|circle|fraction|circuit|charge|cell|leaf|graph/.test(lowerAll) &&
    step.options.length >= 2
  ) {
    return {
      id: `${baseId}-diagram`,
      kind: "choose_diagram",
      badgeLabel: "Check the Visual",
      prompt: `Looking at Mika's live visual for "${step.title}": ${step.question}`,
      options: step.options.slice(0, 4),
      correctAnswer: step.correctAnswer,
      hint: `Inspect the labels and highlight on the teaching board for "${step.title}".`,
      feedbackCorrect: step.celebration || "Spot on! You read the visual accurately.",
      feedbackIncorrect: `Take another look at the diagram — the accurate choice is "${step.correctAnswer}".`,
      nextStepGuidance: {
        onCorrect: "Visual understanding confirmed — advance to the next step or explore the lab controls.",
        onIncorrect: "Try adjusting the Interactive Simulation Lab above to see this relationship visually.",
      },
    };
  }

  // 5. Predict the Result (default active engagement prompt grounded in step question)
  return {
    id: `${baseId}-predict`,
    kind: "predict_result",
    badgeLabel: "Predict the Result",
    prompt: step.question || `What is the key outcome in "${step.title}"?`,
    options:
      step.options.length >= 2
        ? step.options.slice(0, 4)
        : [step.correctAnswer || "Key rule holds", "No change occurs"],
    correctAnswer: step.correctAnswer || step.options[0] || "Key rule holds",
    hint: `Think about the cause-and-effect Mika just highlighted in "${step.title}".`,
    feedbackCorrect: step.celebration || "Great prediction! Your reasoning aligns with NCERT principles.",
    feedbackIncorrect: `Good prediction attempt! The expected result is "${step.correctAnswer}".`,
    nextStepGuidance: {
      onCorrect: "Strong intuition — you are ready to step up the challenge!",
      onIncorrect: "Share your thinking below so Mika can pinpoint the exact step to clarify.",
    },
  };
}
