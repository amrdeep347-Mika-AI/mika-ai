import type {
  DiagnosticAssessment,
  DifficultyType,
  MisconceptionState,
  TeachingDecision,
  Wave5TeachingStrategy,
} from "./schemas";
import {
  getStrategyModalityGroup,
  strategySelectionResultSchema,
  toAdaptiveStrategyName,
  toCanonicalTeachingStrategy,
  type AdaptiveStrategyName,
  type FlexibleStrategyInput,
  type StrategyEffectivenessProfile,
  type StrategySelectionResult,
} from "./adaptiveExplanationSchemas";

/**
 * Module A — Deterministic Adaptive Strategy Selector (Wave 5.2).
 *
 * Selects the optimal next teaching strategy from the 8 Wave 5.2 strategies
 * (while honoring Wave 5.1's `prerequisite_revision` bridge when a real
 * prerequisite gap exists).
 *
 * Core pedagogical guarantees:
 * 1. Deterministic — zero randomness.
 * 2. Evidence-driven — combines Wave 5.1 diagnostic state, actual misconception
 *    evidence, topic/class context, verified visual availability, and trusted
 *    server-side recovery history.
 * 3. Meaningful strategy switching — never repeats a failed explanation without
 *    a meaningful pedagogical/modality change (e.g. verbal -> visual/comparison/worked).
 */

export interface AdaptiveStrategySelectorInput {
  classNumber: number;
  subject: string;
  topic: string;
  question: string;
  wave51Decision: TeachingDecision;
  diagnostic: DiagnosticAssessment | null;
  requestedStrategy?: FlexibleStrategyInput | null;
  triedStrategies?: ReadonlyArray<FlexibleStrategyInput>;
  failedStrategies?: ReadonlyArray<FlexibleStrategyInput>;
  preferredStrategies?: ReadonlyArray<FlexibleStrategyInput>;
  hasVerifiedSimulation: boolean;
  hasVisualDiagramSupport: boolean;
  effectivenessProfile?: StrategyEffectivenessProfile | null;
  activeStrategyBeforeTurn?: FlexibleStrategyInput | null;
  /** Optional Wave 5.3 corrective strategy hint from confirmed misconception diagnosis. */
  misconceptionStrategyHint?: AdaptiveStrategyName | null;
  /** Optional Wave 5.6 active, non-expired, non-contradicted teacher memory strategies. */
  teacherMemoryStrategies?: ReadonlyArray<AdaptiveStrategyName>;
}

function getBaseCandidateOrder(params: {
  classNumber: number;
  misconceptionState: MisconceptionState;
  difficultyType: DifficultyType;
  hasDiagnostic: boolean;
  hasVerifiedSimulation: boolean;
  hasVisualDiagramSupport: boolean;
}): AdaptiveStrategyName[] {
  const {
    classNumber,
    misconceptionState,
    difficultyType,
    hasDiagnostic,
    hasVerifiedSimulation,
    hasVisualDiagramSupport,
  } = params;

  const hasStrongVisual = hasVerifiedSimulation || hasVisualDiagramSupport;

  // 1. Demonstrated understanding -> deepen / transfer, never re-remediate
  if (misconceptionState === "demonstrated_understanding") {
    return [
      "guided_discovery",
      "real_world_application",
      "worked_example",
      "concept_comparison",
      "visual_diagram",
      "visual_analogy",
      "step_by_step_scaffolding",
      "simple_explanation",
    ];
  }

  // 2. Confirmed or likely misconception -> contrastive / visual / worked repair
  if (
    misconceptionState === "confirmed_misconception" ||
    misconceptionState === "likely_misconception"
  ) {
    return hasStrongVisual
      ? [
          "visual_diagram",
          "concept_comparison",
          "visual_analogy",
          "worked_example",
          "step_by_step_scaffolding",
          "real_world_application",
          "simple_explanation",
          "guided_discovery",
        ]
      : [
          "concept_comparison",
          "visual_analogy",
          "worked_example",
          "step_by_step_scaffolding",
          "real_world_application",
          "simple_explanation",
          "visual_diagram",
          "guided_discovery",
        ];
  }

  // 3. Possible careless error or procedural difficulty -> structured scaffolding / worked example
  if (
    misconceptionState === "possible_careless_error" ||
    difficultyType === "procedural"
  ) {
    return [
      "step_by_step_scaffolding",
      "worked_example",
      "visual_diagram",
      "simple_explanation",
      "visual_analogy",
      "guided_discovery",
      "concept_comparison",
      "real_world_application",
    ];
  }

  // 4. Diagnostic insufficient evidence -> invite reasoning gently without dumping answer
  if (hasDiagnostic && misconceptionState === "insufficient_evidence") {
    return [
      "guided_discovery",
      "simple_explanation",
      "visual_analogy",
      "step_by_step_scaffolding",
      "worked_example",
      "visual_diagram",
      "real_world_application",
      "concept_comparison",
    ];
  }

  // 5. Open classroom inquiry calibrated by CBSE cognitive band
  if (classNumber <= 5) {
    return [
      "visual_analogy",
      "real_world_application",
      "simple_explanation",
      "visual_diagram",
      "step_by_step_scaffolding",
      "guided_discovery",
      "worked_example",
      "concept_comparison",
    ];
  }

  if (classNumber >= 11) {
    return [
      "step_by_step_scaffolding",
      "worked_example",
      "visual_diagram",
      "concept_comparison",
      "guided_discovery",
      "real_world_application",
      "visual_analogy",
      "simple_explanation",
    ];
  }

  // Middle & Secondary (Classes 6–10)
  return hasStrongVisual
    ? [
        "visual_analogy",
        "visual_diagram",
        "real_world_application",
        "worked_example",
        "step_by_step_scaffolding",
        "concept_comparison",
        "guided_discovery",
        "simple_explanation",
      ]
    : [
        "visual_analogy",
        "real_world_application",
        "worked_example",
        "step_by_step_scaffolding",
        "concept_comparison",
        "simple_explanation",
        "guided_discovery",
        "visual_diagram",
      ];
}

function detectExplicitStrategyRequest(
  question: string
): AdaptiveStrategyName | null {
  const lower = question.toLowerCase();
  if (
    /\b(compare|difference|versus|vs\.?|confuse between)\b/.test(lower) ||
    /(अंतर|तुलना)/.test(question)
  ) {
    return "concept_comparison";
  }
  if (
    /\b(worked example|solve an example|sample problem|show an example)\b/.test(lower) ||
    /(हल करके|उदाहरण हल)/.test(question)
  ) {
    return "worked_example";
  }
  if (
    /\b(step by step|step-by-step|walk me through)\b/.test(lower) ||
    /(चरण|स्टेप बाय स्टेप)/.test(question)
  ) {
    return "step_by_step_scaffolding";
  }
  if (
    /\b(real[- ]life|daily life|everyday|application|where do we use)\b/.test(lower) ||
    /(दैनिक जीवन|रोज़मर्रा|उपयोग)/.test(question)
  ) {
    return "real_world_application";
  }
  if (
    /\b(draw|diagram|visual|graph|simulate|simulation|show me)\b/.test(lower) ||
    /(चित्र|दिखाओ|डायग्राम)/.test(question)
  ) {
    return "visual_diagram";
  }
  if (
    /\b(discover|hint only|guide me|don'?t tell the answer)\b/.test(lower) ||
    /(खुद समझना|संकेत दो|हिंट)/.test(question)
  ) {
    return "guided_discovery";
  }
  if (
    /\b(analogy|picture it|like what)\b/.test(lower)
  ) {
    return "visual_analogy";
  }
  if (
    /\b(simpler|simple words|very simple|plain language)\b/.test(lower) ||
    /(बहुत सरल|आसान भाषा)/.test(question)
  ) {
    return "simple_explanation";
  }
  return null;
}

/**
 * Deterministically selects the best Wave 5.2 adaptive strategy, enforcing
 * non-repetition and modality pivoting after failed attempts.
 */
export function selectAdaptiveStrategy(
  input: AdaptiveStrategySelectorInput
): StrategySelectionResult {
  const triedAdaptive = (input.triedStrategies ?? []).map(toAdaptiveStrategyName);
  const failedAdaptive = Array.from(
    new Set((input.failedStrategies ?? []).map(toAdaptiveStrategyName))
  );
  const failedSet = new Set<AdaptiveStrategyName>(failedAdaptive);
  const blockedSet = new Set<AdaptiveStrategyName>([
    ...triedAdaptive,
    ...failedAdaptive,
  ]);

  const previousStrategy: AdaptiveStrategyName | null =
    failedAdaptive[failedAdaptive.length - 1] ??
    (input.activeStrategyBeforeTurn
      ? toAdaptiveStrategyName(input.activeStrategyBeforeTurn)
      : triedAdaptive[triedAdaptive.length - 1] ?? null);

  const previousModalityGroup = previousStrategy
    ? getStrategyModalityGroup(previousStrategy)
    : null;

  // 1. Honor Wave 5.1 prerequisite bridge when an authentic prerequisite gap is triggered
  if (
    input.wave51Decision.requiresPrerequisiteRevision &&
    input.wave51Decision.selectedStrategy === "prerequisite_revision" &&
    !(input.failedStrategies ?? []).includes("prerequisite_revision")
  ) {
    const bridgePool: AdaptiveStrategyName[] = input.hasVerifiedSimulation
      ? [
          "visual_diagram",
          "step_by_step_scaffolding",
          "visual_analogy",
          "worked_example",
          "simple_explanation",
          "real_world_application",
          "concept_comparison",
          "guided_discovery",
        ]
      : [
          "step_by_step_scaffolding",
          "visual_analogy",
          "worked_example",
          "simple_explanation",
          "real_world_application",
          "concept_comparison",
          "visual_diagram",
          "guided_discovery",
        ];
    const adaptiveBridgeStrategy =
      bridgePool.find((s) => !failedSet.has(s)) ?? "step_by_step_scaffolding";
    return strategySelectionResultSchema.parse({
      selectedAdaptiveStrategy: adaptiveBridgeStrategy,
      canonicalStrategy: "prerequisite_revision",
      modalityGroup: "foundation_bridge",
      previousStrategy,
      previousModalityGroup,
      modalityChanged: previousModalityGroup !== "foundation_bridge",
      prerequisiteBridgeActive: true,
      usedTrustedEffectivenessBoost: false,
      selectionReason: `Activated prerequisite foundation bridge before returning to "${input.topic}" due to verified prerequisite gap.`,
      avoidedFailedStrategies: failedAdaptive,
    });
  }

  // 2. Explicit user-requested strategy (ONLY if not already failed in this struggle loop)
  if (input.requestedStrategy) {
    const reqAdaptive = toAdaptiveStrategyName(input.requestedStrategy);
    const reqCanonical = toCanonicalTeachingStrategy(input.requestedStrategy);
    if (!failedSet.has(reqAdaptive)) {
      const mod = getStrategyModalityGroup(reqCanonical);
      return strategySelectionResultSchema.parse({
        selectedAdaptiveStrategy: reqAdaptive,
        canonicalStrategy: reqCanonical,
        modalityGroup: mod,
        previousStrategy,
        previousModalityGroup,
        modalityChanged: Boolean(previousModalityGroup && previousModalityGroup !== mod),
        prerequisiteBridgeActive: false,
        usedTrustedEffectivenessBoost: false,
        selectionReason: `Honored explicit student request for "${reqAdaptive}" while verifying it has not previously failed on this concept.`,
        avoidedFailedStrategies: failedAdaptive,
      });
    }
  }

  // 3. Build evidence-based candidate priority list
  const candidateOrder = getBaseCandidateOrder({
    classNumber: input.classNumber,
    misconceptionState: input.wave51Decision.misconceptionState,
    difficultyType: input.wave51Decision.difficultyType,
    hasDiagnostic: Boolean(input.diagnostic),
    hasVerifiedSimulation: input.hasVerifiedSimulation,
    hasVisualDiagramSupport: input.hasVisualDiagramSupport,
  });

  // Never pick `visual_diagram` first if no visual/simulation support exists (keep it last as fallback)
  const viableCandidates =
    input.hasVerifiedSimulation || input.hasVisualDiagramSupport
      ? candidateOrder
      : [
          ...candidateOrder.filter((s) => s !== "visual_diagram"),
          "visual_diagram" as AdaptiveStrategyName,
        ];

  // Explicit intent in question (if untried and not failed)
  const intentStrategy = detectExplicitStrategyRequest(input.question);
  if (intentStrategy && !blockedSet.has(intentStrategy)) {
    const mod = getStrategyModalityGroup(intentStrategy);
    return strategySelectionResultSchema.parse({
      selectedAdaptiveStrategy: intentStrategy,
      canonicalStrategy: toCanonicalTeachingStrategy(intentStrategy),
      modalityGroup: mod,
      previousStrategy,
      previousModalityGroup,
      modalityChanged: Boolean(previousModalityGroup && previousModalityGroup !== mod),
      prerequisiteBridgeActive: false,
      usedTrustedEffectivenessBoost: false,
      selectionReason: `Selected "${intentStrategy}" matching student's explicit question intent without repeating failed strategies.`,
      avoidedFailedStrategies: failedAdaptive,
    });
  }

  // 4. Trusted server-side effectiveness boost (ONLY strategies with verified confusion->understanding recoveries!)
  const verifiedTop = input.effectivenessProfile?.available
    ? input.effectivenessProfile.topVerifiedStrategies
    : [];

  const mustPivotModality = failedAdaptive.length > 0 && previousModalityGroup !== null;

  const trustedBoostCandidate = verifiedTop.find((s) => {
    if (blockedSet.has(s)) return false;
    if (
      s === "visual_diagram" &&
      !input.hasVerifiedSimulation &&
      !input.hasVisualDiagramSupport
    ) {
      return false;
    }
    if (mustPivotModality && getStrategyModalityGroup(s) === previousModalityGroup) {
      return false;
    }
    // Keep top 5 pedagogically aligned strategies eligible for effectiveness boost
    return viableCandidates.slice(0, 5).includes(s);
  });

  if (trustedBoostCandidate) {
    const mod = getStrategyModalityGroup(trustedBoostCandidate);
    const metrics = input.effectivenessProfile?.byStrategy[trustedBoostCandidate];
    return strategySelectionResultSchema.parse({
      selectedAdaptiveStrategy: trustedBoostCandidate,
      canonicalStrategy: toCanonicalTeachingStrategy(trustedBoostCandidate),
      modalityGroup: mod,
      previousStrategy,
      previousModalityGroup,
      modalityChanged: Boolean(previousModalityGroup && previousModalityGroup !== mod),
      prerequisiteBridgeActive: false,
      usedTrustedEffectivenessBoost: true,
      selectionReason: `Prioritized "${trustedBoostCandidate}" based on trusted server history (${metrics?.verifiedRecoveries ?? 1} verified recovery${(metrics?.verifiedRecoveries ?? 1) === 1 ? "" : "ies"}, ${metrics?.recoveryRatePct ?? 100}% verified recovery rate).`,
      avoidedFailedStrategies: failedAdaptive,
    });
  }

  // 5. Enforce meaningful modality shift after failed explanations
  let selectedAdaptive: AdaptiveStrategyName | undefined;
  let selectionReason: string;

  if (mustPivotModality) {
    selectedAdaptive = viableCandidates.find(
      (s) =>
        !blockedSet.has(s) && getStrategyModalityGroup(s) !== previousModalityGroup
    );
    if (selectedAdaptive) {
      selectionReason = `Switched from failed "${previousStrategy}" (${previousModalityGroup}) to "${selectedAdaptive}" (${getStrategyModalityGroup(selectedAdaptive)}) for a genuine teaching modality change.`;
    } else {
      selectedAdaptive = viableCandidates.find((s) => !failedSet.has(s));
      selectionReason = selectedAdaptive
        ? `Selected non-failed strategy "${selectedAdaptive}" after exploring primary modalities.`
        : `All strategies previously attempted; cycling deterministically to "${viableCandidates[triedAdaptive.length % viableCandidates.length]}" with deepened scaffolding.`;
    }
  } else {
    // Honor untried, non-failed preferred strategy consistent with Wave 1–5.1 contract
    const preferredAdaptive = (input.preferredStrategies ?? []).map(
      toAdaptiveStrategyName
    );
    const preferredMatch = preferredAdaptive.find(
      (s) =>
        !blockedSet.has(s) &&
        viableCandidates.includes(s) &&
        (s !== "visual_diagram" ||
          input.hasVerifiedSimulation ||
          input.hasVisualDiagramSupport)
    );

    if (preferredMatch) {
      selectedAdaptive = preferredMatch;
      selectionReason = `Selected "${preferredMatch}" aligned with ${input.wave51Decision.misconceptionState} evidence and student preference.`;
    } else if (
      input.misconceptionStrategyHint &&
      !blockedSet.has(input.misconceptionStrategyHint) &&
      (input.misconceptionStrategyHint !== "visual_diagram" ||
        input.hasVerifiedSimulation ||
        input.hasVisualDiagramSupport)
    ) {
      selectedAdaptive = input.misconceptionStrategyHint;
      selectionReason = `Selected "${input.misconceptionStrategyHint}" aligned with Wave 5.3 diagnosed misconception correction strategy.`;
    } else {
      const memoryMatch = (input.teacherMemoryStrategies ?? []).find(
        (s) =>
          !blockedSet.has(s) &&
          viableCandidates.slice(0, 5).includes(s) &&
          (s !== "visual_diagram" ||
            input.hasVerifiedSimulation ||
            input.hasVisualDiagramSupport)
      );
      if (memoryMatch) {
        selectedAdaptive = memoryMatch;
        selectionReason = `Selected "${memoryMatch}" softly guided by active, non-contradicted Wave 5.6 teacher memory preference.`;
      } else {
        selectedAdaptive = viableCandidates.find((s) => !blockedSet.has(s));
        selectionReason = selectedAdaptive
          ? `Selected "${selectedAdaptive}" deterministically from Wave 5.1 diagnosis (${input.wave51Decision.misconceptionState}, difficulty: ${input.wave51Decision.difficultyType}, Class ${input.classNumber}).`
          : `Cycled deterministically to "${viableCandidates[triedAdaptive.length % viableCandidates.length]}" after trying prior strategies.`;
      }
    }
  }

  const finalAdaptive: AdaptiveStrategyName =
    selectedAdaptive ??
    viableCandidates[triedAdaptive.length % viableCandidates.length];
  let finalCanonical: Wave5TeachingStrategy =
    toCanonicalTeachingStrategy(finalAdaptive);

  // Preserve Wave 5.1's `guided_check` canonical compatibility on first unverified diagnostic turns
  // when `guided_discovery` is selected for `insufficient_evidence`, keeping `selectedAdaptiveStrategy` explicit.
  if (
    finalAdaptive === "guided_discovery" &&
    input.diagnostic &&
    input.wave51Decision.misconceptionState === "insufficient_evidence" &&
    !(input.failedStrategies ?? []).includes("guided_check") &&
    !(input.triedStrategies ?? []).includes("guided_check")
  ) {
    finalCanonical = "guided_check";
  }

  const modalityGroup = getStrategyModalityGroup(finalAdaptive);

  return strategySelectionResultSchema.parse({
    selectedAdaptiveStrategy: finalAdaptive,
    canonicalStrategy: finalCanonical,
    modalityGroup,
    previousStrategy,
    previousModalityGroup,
    modalityChanged: Boolean(
      previousModalityGroup && previousModalityGroup !== modalityGroup
    ),
    prerequisiteBridgeActive: false,
    usedTrustedEffectivenessBoost: false,
    selectionReason,
    avoidedFailedStrategies: failedAdaptive,
  });
}
