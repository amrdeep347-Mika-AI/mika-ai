export type PlanTierId = "free" | "student_premium" | "family" | "school";

export interface PlanConcept {
  id: PlanTierId;
  name: string;
  billingActive: boolean;
  priceLabel: string;
  summary: string;
  dailyAiChatLimit: number;
  dailyQuizLimit: number;
  demoTopicLimit: number;
  bilingualSupport: boolean;
  highlights: string[];
}

export const BILLING_ENABLED = false;

export const MIKA_PLAN_CONCEPTS: PlanConcept[] = [
  {
    id: "free",
    name: "Free Starter",
    billingActive: true,
    priceLabel: "Free today",
    summary: "Try 3 demo lessons without an account, or sign in to save your progress.",
    dailyAiChatLimit: 20,
    dailyQuizLimit: 10,
    demoTopicLimit: 3,
    bilingualSupport: true,
    highlights: [
      "3 free visitor demo lessons",
      "English, Hindi & Hinglish classroom",
      "Saved student progress & badges",
    ],
  },
  {
    id: "student_premium",
    name: "Student Premium",
    billingActive: false,
    priceLabel: "Pricing TBD",
    summary: "Planned individual tier for higher daily AI tutoring and adaptive quizzes.",
    dailyAiChatLimit: 200,
    dailyQuizLimit: 100,
    demoTopicLimit: 3,
    bilingualSupport: true,
    highlights: [
      "Extended daily AI chat limits",
      "Unlimited adaptive quizzes & homework help",
      "Priority lesson caching across NCERT classes",
    ],
  },
  {
    id: "family",
    name: "Family Plan",
    billingActive: false,
    priceLabel: "Pricing TBD",
    summary: "Planned multi-child household account with parent summaries.",
    dailyAiChatLimit: 400,
    dailyQuizLimit: 200,
    demoTopicLimit: 3,
    bilingualSupport: true,
    highlights: [
      "Multiple isolated student profiles",
      "Unified parent progress overview",
      "Full NCERT bilingual access",
    ],
  },
  {
    id: "school",
    name: "School Plan",
    billingActive: false,
    priceLabel: "Custom (TBD)",
    summary: "Planned school rollout with classroom cohorts and teacher insights.",
    dailyAiChatLimit: 1000,
    dailyQuizLimit: 500,
    demoTopicLimit: 3,
    bilingualSupport: true,
    highlights: [
      "Classroom cohort onboarding",
      "Board-aligned chapter readiness",
      "Dedicated deployment & SLA support",
    ],
  },
];

export function getPlanConcept(tier: PlanTierId = "free"): PlanConcept {
  return (
    MIKA_PLAN_CONCEPTS.find((p) => p.id === tier) ?? MIKA_PLAN_CONCEPTS[0]
  );
}

export function getStudentEntitlements(
  subscriptionTier?: PlanTierId | null,
  status?: string | null
) {
  const isActivePaid =
    BILLING_ENABLED &&
    Boolean(subscriptionTier && subscriptionTier !== "free") &&
    (status === "active" || status === "trialing");

  const effectiveTier: PlanTierId = isActivePaid
    ? (subscriptionTier as PlanTierId)
    : "free";

  return {
    effectiveTier,
    billingEnabled: BILLING_ENABLED,
    limits: getPlanConcept(effectiveTier),
  };
}
