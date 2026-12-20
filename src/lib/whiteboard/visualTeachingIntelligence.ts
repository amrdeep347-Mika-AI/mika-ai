import type { SimulationKind } from "./sceneTypes";
import {
  resolveInteractiveSimulationId,
  type InteractiveSimulationId,
} from "@/lib/simulations/simulationCatalog";

export type VisualModality =
  | "scientific-simulation"
  | "mathematical-visualisation"
  | "graph"
  | "diagram"
  | "animation"
  | "comparison"
  | "timeline"
  | "labelled-illustration"
  | "concise-explanation";

export interface VisualTeachingPlan {
  modality: VisualModality;
  modalityLabel: string;
  shouldAnimate: boolean;
  rationale: string;
  recommendedSimulationId: InteractiveSimulationId | null;
  ncertFocusTag: string;
}

export interface VisualPlanInput {
  subjectName?: string;
  chapterName?: string;
  topicName?: string;
  stepTitle?: string;
  boardInstruction?: string;
  boardContent?: string;
  teacherSpeech?: string;
  detectedSimulationKind?: SimulationKind;
}

const SIMPLE_DEFINITION_RE =
  /^\s*(?:definition|meaning|glossary|what is a |define |vocabulary|terminology|summary note|key term)\b/i;

const COMPARISON_RE =
  /\b(compare|comparison|contrast|versus|vs\.?|difference between|unlike|distinguish|similarities and differences)\b|अंतर|तुलना/i;

const TIMELINE_RE =
  /\b(timeline|chronolog|century|dynasty|empire|era|period|evolution of|1[5-9]\d{2}|20[0-2]\d)\b|कालक्रम|इतिहास/i;

const LABELLED_ILLUSTRATION_RE =
  /\b(organelle|nucleus|cytoplasm|chloroplast|anatomy|parts of a|structure of|label(?:led)? diagram|layers of|globe|hemisphere|solar system)\b|संरचना|अंग|नामांकित/i;

const GRAPH_RE =
  /\b(graph|coordinate|plot|slope|intercept|parabola|x-axis|y-axis|cartesian|histogram|bar graph)\b|ग्राफ|निर्देशांक/i;

const DIAGRAM_FLOW_RE =
  /\b(draw|construct|sketch|step-by-step|flow|circuit|ray|angle|triangle|square|rectangle|circle|line segment|arrow|diagram)\b|आरेख|खींचें|बनाएँ/i;

/**
 * Topic-aware Visual Teaching Intelligence Engine.
 * Chooses the single most educationally effective visual representation for each
 * NCERT/CBSE lesson step and explicitly suppresses unnecessary animations for
 * simple standalone definitions.
 */
export function planVisualTeachingStrategy(
  input: VisualPlanInput
): VisualTeachingPlan {
  const subject = (input.subjectName ?? "General").trim();
  const topic = (input.topicName ?? input.stepTitle ?? "Concept").trim();
  const titleAndInstr = `${input.stepTitle ?? ""} ${input.boardInstruction ?? ""}`.trim();
  const combined = `${subject} ${input.chapterName ?? ""} ${topic} ${titleAndInstr} ${input.boardContent ?? ""} ${input.teacherSpeech ?? ""}`;

  const simId = resolveInteractiveSimulationId({
    subjectName: input.subjectName,
    chapterName: input.chapterName,
    topicName: input.topicName,
    stepTitle: input.stepTitle,
    boardContent: input.boardContent,
    teacherSpeech: input.teacherSpeech,
    boardSimulationKind: input.detectedSimulationKind,
  });

  // 1. Suppress unnecessary animations for simple standalone text definitions
  const isPureDefinition =
    SIMPLE_DEFINITION_RE.test(titleAndInstr) &&
    !simId &&
    !GRAPH_RE.test(combined) &&
    !TIMELINE_RE.test(combined) &&
    !COMPARISON_RE.test(combined) &&
    !LABELLED_ILLUSTRATION_RE.test(combined) &&
    !DIAGRAM_FLOW_RE.test(titleAndInstr);

  if (isPureDefinition) {
    return {
      modality: "concise-explanation",
      modalityLabel: "Focused Definition",
      shouldAnimate: false,
      rationale:
        "Simple conceptual definition — clear, uncluttered chalk notes aid retention better than decorative animation.",
      recommendedSimulationId: null,
      ncertFocusTag: `${subject} • Key Definition`,
    };
  }

  // 2. Chronological timelines (History / sequential eras)
  if (
    input.detectedSimulationKind === "history-timeline" ||
    (TIMELINE_RE.test(combined) && !simId)
  ) {
    return {
      modality: "timeline",
      modalityLabel: "Chronological Timeline",
      shouldAnimate: true,
      rationale:
        "Chronological progression helps students connect cause-and-effect across historical milestones.",
      recommendedSimulationId: null,
      ncertFocusTag: `${subject} • Timeline`,
    };
  }

  // 3. Coordinate & algebraic graphs
  if (GRAPH_RE.test(combined) || simId === "math-graphs") {
    return {
      modality: "graph",
      modalityLabel: "Coordinate Graph",
      shouldAnimate: true,
      rationale:
        "Plotting points and curves progressively builds intuition for slope, intercepts, and functional relationships.",
      recommendedSimulationId: simId ?? "math-graphs",
      ncertFocusTag: `${subject} • Graph Analysis`,
    };
  }

  // 4. Labelled biological / geological / anatomical illustrations
  if (
    LABELLED_ILLUSTRATION_RE.test(combined) &&
    (simId === "biology-cell" || !simId || input.detectedSimulationKind === "cell-diagram")
  ) {
    return {
      modality: "labelled-illustration",
      modalityLabel: "Labelled Illustration",
      shouldAnimate: true,
      rationale:
        "Inspectable labelled parts help students link structure directly to NCERT function.",
      recommendedSimulationId: simId,
      ncertFocusTag: `${subject} • Structural Anatomy`,
    };
  }

  // 5. Structured comparisons (when comparing two ideas without a deeper lab override)
  if (COMPARISON_RE.test(titleAndInstr) && !simId) {
    return {
      modality: "comparison",
      modalityLabel: "Concept Comparison",
      shouldAnimate: false,
      rationale:
        "Side-by-side comparison clarifies distinctions cleanly without excessive motion.",
      recommendedSimulationId: null,
      ncertFocusTag: `${subject} • Contrast & Distinguish`,
    };
  }

  // 6. Interactive Scientific Simulations (Physics / Chemistry / Biology processes)
  if (
    simId &&
    (simId.startsWith("physics-") ||
      simId.startsWith("chemistry-") ||
      simId.startsWith("biology-"))
  ) {
    return {
      modality: "scientific-simulation",
      modalityLabel: "Scientific Simulation",
      shouldAnimate: true,
      rationale:
        "Cause-and-effect scientific processes are understood far faster when students manipulate real variables and watch physical responses.",
      recommendedSimulationId: simId,
      ncertFocusTag: `${subject} • Interactive Lab`,
    };
  }

  // 7. Mathematical Visualisations (Fractions, Angles, Shapes, Area/Perimeter, Algebra, Probability)
  if (simId && simId.startsWith("math-")) {
    return {
      modality: "mathematical-visualisation",
      modalityLabel: "Math Visualisation",
      shouldAnimate: true,
      rationale:
        "Visual mathematical models connect symbolic notation directly to proportional, geometric, or algebraic meaning.",
      recommendedSimulationId: simId,
      ncertFocusTag: `${subject} • Visual Model`,
    };
  }

  // 8. Step-by-step Diagram or Conceptual Animation
  if (DIAGRAM_FLOW_RE.test(combined)) {
    return {
      modality: "diagram",
      modalityLabel: "Step-by-Step Diagram",
      shouldAnimate: true,
      rationale:
        "Progressive board sketching mirrors a human teacher building the diagram piece by piece.",
      recommendedSimulationId: null,
      ncertFocusTag: `${subject} • Diagram`,
    };
  }

  if (input.detectedSimulationKind) {
    return {
      modality: "animation",
      modalityLabel: "Animated Walkthrough",
      shouldAnimate: true,
      rationale:
        "Guided motion highlights transitions across steps while staying aligned with spoken explanation.",
      recommendedSimulationId: null,
      ncertFocusTag: `${subject} • Visual Walkthrough`,
    };
  }

  // 9. Conservative default: avoid gratuitous animations on plain verbal explanations
  return {
    modality: "concise-explanation",
    modalityLabel: "Focused Concept Notes",
    shouldAnimate: false,
    rationale:
      "Text-focused concept note — clean visual hierarchy without unnecessary motion.",
    recommendedSimulationId: null,
    ncertFocusTag: `${subject} • Concept Note`,
  };
}
