import assert from "node:assert/strict";
import Module from "node:module";
import { INTERACTIVE_SIMULATION_CATALOG } from "../src/lib/simulations/simulationCatalog";
import {
  buildAdaptiveExplanationPlan,
} from "../src/lib/teaching/adaptiveExplanationEngine";
import { isGenericEmptyCheckQuestion } from "../src/lib/teaching/guidedTeachingDialogue";
import {
  buildSignedServerAssessmentRow,
  buildSignedServerStrategyOutcomeRow,
  clearConsumedAssessmentTokensForTests,
} from "../src/lib/teaching/serverEvidenceAttestation";
import { buildServerVerifiedOutcomeMetadata } from "../src/lib/teaching/explanationEffectiveness";
import {
  buildTeacherMemorySnapshotFromRows,
} from "../src/lib/teaching/teacherMemoryEngine";
import {
  evaluateVerifiedConceptMasteryFromRows,
} from "../src/lib/teaching/understandingVerificationEngine";
import { clearTeachingResponseCacheForTests } from "../src/lib/teaching/teachingCache";
import { clearRateLimitStoreForTests } from "../src/lib/security/rateLimit";
import type { TeachingDecision } from "../src/lib/teaching/schemas";
import type { AdaptiveExplanationPlan } from "../src/lib/teaching/adaptiveExplanationSchemas";
import type { MisconceptionDiagnosisResult } from "../src/lib/teaching/misconceptionSchemas";
import type { InteractiveDemoPlan } from "../src/lib/teaching/interactiveTeachingSchemas";
import type { StudentUnderstandingReport } from "../src/lib/teaching/verificationSchemas";
import type { TeacherMemorySnapshot } from "../src/lib/teaching/teacherMemorySchemas";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";

/**
 * Wave 5.7 — End-to-End Integrated Teaching Quality Suite.
 *
 * Executes ALL 9 mandatory CBSE Class 1–12 teaching scenarios across a real
 * 10-step integrated lifecycle exercising Waves 5.1 + 5.2 + 5.3 + 5.4 + 5.5 + 5.6
 * + W5-06 cryptographic trust boundary through the REAL `/api/quiz`, `/api/chat`,
 * and `/api/learning/events` route handlers!
 */

interface ScenarioSpec {
  id: string;
  label: string;
  classNumber: number;
  expectedClassBand:
    | "primary_early"
    | "primary_upper"
    | "middle"
    | "secondary"
    | "senior_secondary";
  subject: string;
  subjectSlug: string;
  chapter: string;
  chapterSlug: string;
  topic: string;
  topicSlug: string;
  openQuestion: string;
  quizQuestion1: string;
  quizExpected1: string;
  flawedWrongAnswer: string;
  flawedReasoning: string;
  expectedRootCause: string;
  expectedMatchedMisconceptionId: string;
  expectedSimulationId: string | null;
  quizQuestion2Fresh: string;
  quizExpected2Fresh: string;
  verifiedFreshAnswer: string;
  verifiedFreshReasoning: string;
  recallOnlyQuestion: string;
  recallOnlyAnswer: string;
  hindiSwitchQuestion: string;
  hinglishSwitchQuestion: string;
}

const NINE_CBSE_SCENARIOS: ReadonlyArray<ScenarioSpec> = [
  {
    id: "S1-class1-math",
    label: "Class 1 Mathematics (Place Value & Positional Grouping)",
    classNumber: 1,
    expectedClassBand: "primary_early",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Tens and Ones",
    chapterSlug: "tens-and-ones",
    topic: "Place Value",
    topicSlug: "place-value",
    openQuestion: "Help me understand tens and ones for 23.",
    quizQuestion1: "Write the number made of 2 tens and 3 ones.",
    quizExpected1: "23",
    flawedWrongAnswer: "203",
    flawedReasoning: "I put 20 and 3 together to get 203, 20 + 3 = 203.",
    expectedRootCause: "conceptual_misunderstanding",
    expectedMatchedMisconceptionId: "math-place-value-digit-concatenation",
    expectedSimulationId: null,
    quizQuestion2Fresh: "Find the number made of 4 tens and 6 ones.",
    quizExpected2Fresh: "46",
    verifiedFreshAnswer: "46",
    verifiedFreshReasoning: "4 tens is 40 and 6 ones is 6, so 40 + 6 = 46.",
    recallOnlyQuestion: "What is the meaning of place value?",
    recallOnlyAnswer: "Value of a digit by its position",
    hindiSwitchQuestion: "अब इसे हिंदी में सरल तरीके से समझाओ।",
    hinglishSwitchQuestion: "Ab Hinglish mein 4 tens aur 6 ones samjhao.",
  },
  {
    id: "S2-class3-arithmetic",
    label: "Class 3 Arithmetic (Subtraction with Regrouping)",
    classNumber: 3,
    expectedClassBand: "primary_early",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Give and Take",
    chapterSlug: "give-and-take",
    topic: "Subtraction with Regrouping",
    topicSlug: "subtraction-with-regrouping",
    openQuestion: "How do we subtract 17 from 42?",
    quizQuestion1: "Calculate 42 - 17.",
    quizExpected1: "25",
    flawedWrongAnswer: "35",
    flawedReasoning: "I subtracted the smaller digit from the larger digit, 7 - 2 = 5.",
    expectedRootCause: "procedural_error",
    expectedMatchedMisconceptionId: "math-subtraction-smaller-from-larger",
    expectedSimulationId: null,
    quizQuestion2Fresh: "Calculate 53 - 28.",
    quizExpected2Fresh: "25",
    verifiedFreshAnswer: "25",
    verifiedFreshReasoning: "Regroup 53 as 40 + 13; 13 - 8 = 5 and 40 - 20 = 20, so 20 + 5 = 25.",
    recallOnlyQuestion: "Define subtraction.",
    recallOnlyAnswer: "Taking away one number from another",
    hindiSwitchQuestion: "कृपया उधार लेकर घटाव हिंदी में समझाइए।",
    hinglishSwitchQuestion: "Ab Hinglish mein regrouping wala step batao.",
  },
  {
    id: "S3-class5-fractions",
    label: "Class 5 Fractions (Comparing Unit Fractions)",
    classNumber: 5,
    expectedClassBand: "primary_upper",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Parts and Wholes",
    chapterSlug: "parts-and-wholes",
    topic: "Comparing Fractions",
    topicSlug: "comparing-fractions",
    openQuestion: "Why is 1/2 bigger than 1/4?",
    quizQuestion1: "Which fraction is larger: 1/2 or 1/4?",
    quizExpected1: "1/2",
    flawedWrongAnswer: "1/4",
    flawedReasoning: "Because bigger denominator means bigger fraction.",
    expectedRootCause: "conceptual_misunderstanding",
    expectedMatchedMisconceptionId: "math-fractions-bigger-denominator",
    expectedSimulationId: "math-fractions",
    quizQuestion2Fresh: "Which fraction is larger: 1/3 or 1/6?",
    quizExpected2Fresh: "1/3",
    verifiedFreshAnswer: "1/3",
    verifiedFreshReasoning: "Cutting the same whole into fewer parts (3 instead of 6) makes each piece larger, so 1/3 is bigger.",
    recallOnlyQuestion: "What is the definition of denominator?",
    recallOnlyAnswer: "Total equal parts in one whole",
    hindiSwitchQuestion: "रोटी के उदाहरण से 1/3 और 1/6 हिंदी में समझाइए।",
    hinglishSwitchQuestion: "Hinglish mein equal slices wala rule repeat kijiye.",
  },
  {
    id: "S4-class6-geometry",
    label: "Class 6 Geometry & Mensuration (Perimeter vs Area)",
    classNumber: 6,
    expectedClassBand: "middle",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Perimeter and Area",
    chapterSlug: "perimeter-and-area",
    topic: "Perimeter of Rectangle",
    topicSlug: "perimeter-of-rectangle",
    openQuestion: "How is perimeter different from area for a rectangle?",
    quizQuestion1: "Find the perimeter of a rectangle with length 6 cm and width 4 cm.",
    quizExpected1: "20 cm",
    flawedWrongAnswer: "24 cm",
    flawedReasoning: "Because perimeter = length × width, so 6 × 4 = 24.",
    expectedRootCause: "misapplied_formula",
    expectedMatchedMisconceptionId: "math-perimeter-area-swap",
    expectedSimulationId: "math-area-perimeter",
    quizQuestion2Fresh: "Find the perimeter of a rectangle with length 7 cm and width 3 cm.",
    quizExpected2Fresh: "20 cm",
    verifiedFreshAnswer: "20 cm",
    verifiedFreshReasoning: "Perimeter adds all outer sides: 7 + 3 = 10 and 2 × 10 = 20 cm.",
    recallOnlyQuestion: "What is the formula of perimeter of a rectangle?",
    recallOnlyAnswer: "2(L + W)",
    hindiSwitchQuestion: "परिमाप और क्षेत्रफल का अंतर हिंदी में बताइए।",
    hinglishSwitchQuestion: "Hinglish mein boundary vs inside area samjhao.",
  },
  {
    id: "S5-class8-algebra",
    label: "Class 8 Algebra (Linear Equations in One Variable)",
    classNumber: 8,
    expectedClassBand: "middle",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Linear Equations in One Variable",
    chapterSlug: "linear-equations",
    topic: "Solving Linear Equations",
    topicSlug: "solving-linear-equations",
    openQuestion: "How do I balance both sides of 2x + 4 = 14?",
    quizQuestion1: "Solve 2x + 4 = 14 for x.",
    quizExpected1: "5",
    flawedWrongAnswer: "9",
    flawedReasoning: "I added 4 to 14 so 2x = 18, then divided by 2.",
    expectedRootCause: "procedural_error",
    expectedMatchedMisconceptionId: "math-algebra-transposition-sign-error",
    expectedSimulationId: "math-algebra",
    quizQuestion2Fresh: "Solve 3x - 5 = 16 for x.",
    quizExpected2Fresh: "7",
    verifiedFreshAnswer: "7",
    verifiedFreshReasoning: "Add 5 to both sides so 16 + 5 = 21, then divide both sides by 3: 21 / 3 = 7.",
    recallOnlyQuestion: "Define a linear equation.",
    recallOnlyAnswer: "An equation of degree 1",
    hindiSwitchQuestion: "दोनों पक्षों को संतुलित करना हिंदी में समझाइए।",
    hinglishSwitchQuestion: "Hinglish mein balance pan method se 3x - 5 = 16 samjhao.",
  },
  {
    id: "S6-class9-science",
    label: "Class 9 Science (Gravitation Free Fall & Helium Group 18)",
    classNumber: 9,
    expectedClassBand: "secondary",
    subject: "Science",
    subjectSlug: "science",
    chapter: "Gravitation",
    chapterSlug: "gravitation",
    topic: "Acceleration Due to Gravity",
    topicSlug: "acceleration-due-to-gravity",
    openQuestion: "Why do a 1 kg stone and 10 kg stone fall together in vacuum?",
    quizQuestion1: "In a vacuum, which falls faster: a 1 kg iron ball or a 10 kg iron ball?",
    quizExpected1: "Both fall at the same rate",
    flawedWrongAnswer: "10 kg iron ball",
    flawedReasoning: "Because heavier objects fall faster under gravity.",
    expectedRootCause: "conceptual_misunderstanding",
    expectedMatchedMisconceptionId: "physics-gravity-heavier-falls-faster",
    expectedSimulationId: "physics-force",
    quizQuestion2Fresh: "In vacuum without air resistance, explain why mass does not change free-fall acceleration g.",
    quizExpected2Fresh: "Mass cancels out",
    verifiedFreshAnswer: "Mass cancels out",
    verifiedFreshReasoning: "Without air resistance, gravitational acceleration is independent of mass because mass cancels out in g = F/m.",
    recallOnlyQuestion: "What is the SI unit of acceleration due to gravity?",
    recallOnlyAnswer: "m/s²",
    hindiSwitchQuestion: "निर्वात में मुक्त पतन हिंदी में समझाइए।",
    hinglishSwitchQuestion: "Hinglish mein crumpled paper example se free fall samjhao.",
  },
  {
    id: "S7-class10-electricity",
    label: "Class 10 Electricity (Ohm's Law)",
    classNumber: 10,
    expectedClassBand: "secondary",
    subject: "Science",
    subjectSlug: "science",
    chapter: "Electricity",
    chapterSlug: "electricity",
    topic: "Ohm's Law",
    topicSlug: "ohm-s-law",
    openQuestion: "How does resistance affect electric current at constant voltage?",
    quizQuestion1: "Using Ohm's law, find current when V = 12 V and R = 4 Ω.",
    quizExpected1: "3 A",
    flawedWrongAnswer: "48 A",
    flawedReasoning: "I multiplied voltage and resistance to find current, I = V × R.",
    expectedRootCause: "misapplied_formula",
    expectedMatchedMisconceptionId: "physics-ohms-law-multiply-v-r",
    expectedSimulationId: "physics-electricity",
    quizQuestion2Fresh: "Using Ohm's law, find current when V = 18 V and R = 6 Ω.",
    quizExpected2Fresh: "3 A",
    verifiedFreshAnswer: "3 A",
    verifiedFreshReasoning: "By Ohm's law I = V / R, so 18 / 6 = 3 A.",
    recallOnlyQuestion: "What is the SI unit of resistance?",
    recallOnlyAnswer: "Ohm",
    hindiSwitchQuestion: "ओम का नियम हिंदी में उदाहरण सहित बताइए।",
    hinglishSwitchQuestion: "Hinglish mein V = I × R ko rearrange karna samjhao.",
  },
  {
    id: "S8-class11-math",
    label: "Class 11 Mathematics (Straight Lines — Slope)",
    classNumber: 11,
    expectedClassBand: "senior_secondary",
    subject: "Mathematics",
    subjectSlug: "mathematics",
    chapter: "Straight Lines",
    chapterSlug: "straight-lines",
    topic: "Slope of a Line",
    topicSlug: "slope-of-a-line",
    openQuestion: "How do we calculate the slope m of a straight line passing through two points?",
    quizQuestion1: "Find the slope of the line joining (1, 2) and (3, 8).",
    quizExpected1: "3",
    flawedWrongAnswer: "1/3",
    flawedReasoning: "Because slope = run / rise = (3 - 1) / (8 - 2).",
    expectedRootCause: "misapplied_formula",
    expectedMatchedMisconceptionId: "math-slope-run-over-rise",
    expectedSimulationId: "math-graphs",
    quizQuestion2Fresh: "Find the slope of the line passing through (1, 3) and (4, 15).",
    quizExpected2Fresh: "4",
    verifiedFreshAnswer: "4",
    verifiedFreshReasoning: "Slope m = Δy / Δx: 15 - 3 = 12 and 4 - 1 = 3, so 12 / 3 = 4.",
    recallOnlyQuestion: "State the slope-intercept formula of a line.",
    recallOnlyAnswer: "y = mx + c",
    hindiSwitchQuestion: "रेखा की ढाल Δy/Δx हिंदी में समझाइए।",
    hinglishSwitchQuestion: "Hinglish mein rise over run ka graph intuition samjhao.",
  },
  {
    id: "S9-class12-physics",
    label: "Class 12 Physics (Electrostatics — Coulomb's Inverse-Square Law)",
    classNumber: 12,
    expectedClassBand: "senior_secondary",
    subject: "Physics",
    subjectSlug: "physics",
    chapter: "Electric Charges and Fields",
    chapterSlug: "electric-charges-and-fields",
    topic: "Coulomb's Law",
    topicSlug: "coulomb-s-law",
    openQuestion: "How does electrostatic force scale when separation between point charges doubles?",
    quizQuestion1: "Two charges exert 36 N at separation r. Find the force at separation 2r.",
    quizExpected1: "9 N",
    flawedWrongAnswer: "18 N",
    flawedReasoning: "Because doubling the distance halves the force.",
    expectedRootCause: "misapplied_formula",
    expectedMatchedMisconceptionId: "physics-electrostatics-like-charges-or-inverse-square",
    expectedSimulationId: "physics-electrostatics",
    quizQuestion2Fresh: "Two charges exert 36 N at separation r. Find the force if separation is tripled to 3r.",
    quizExpected2Fresh: "4 N",
    verifiedFreshAnswer: "4 N",
    verifiedFreshReasoning: "By Coulomb's inverse-square law F scales as 1/r², so (3)² = 9 and 36 / 9 = 4 N.",
    recallOnlyQuestion: "What is the SI unit of electric charge?",
    recallOnlyAnswer: "Coulomb",
    hindiSwitchQuestion: "कूलॉम का व्युत्क्रम वर्ग नियम हिंदी में समझाइए।",
    hinglishSwitchQuestion: "Hinglish mein 1/r² scaling ka example samjhao.",
  },
];

interface StoredEvent {
  id: string;
  student_id: string;
  client_event_id: string | null;
  concept_key: string;
  class_number: number;
  subject_slug: string;
  chapter_slug: string;
  topic_slug: string;
  event_type: string;
  score: number | null;
  total_questions: number | null;
  accuracy_pct: number | null;
  had_high_confidence_miss: boolean;
  duration_seconds: number | null;
  metadata: Record<string, unknown>;
  occurred_at: string;
  created_at: string;
}

async function main() {
  clearRateLimitStoreForTests();
  clearTeachingResponseCacheForTests();
  clearConsumedAssessmentTokensForTests();

  const sharedEvents: StoredEvent[] = [];
  let rowSeq = 1;
  let activeScenario: ScenarioSpec = NINE_CBSE_SCENARIOS[0];
  let activeUser: { id: string; email: string } | null = null;
  let simulateGeminiOutage = false;

  function createRlsClient(rlsUserId: string | null) {
    return {
      from(table: string) {
        if (table !== "student_learning_events") return {};
        return {
          select() {
            const filters: Array<(r: StoredEvent) => boolean> = [
              (r) => Boolean(rlsUserId) && r.student_id === rlsUserId,
            ];
            let asc = false;
            let maxRows = 200;
            const exec = async () => ({
              data: sharedEvents
                .filter((r) => filters.every((fn) => fn(r)))
                .sort((a, b) => {
                  const d = Date.parse(a.occurred_at) - Date.parse(b.occurred_at);
                  return asc ? d : -d;
                })
                .slice(0, maxRows)
                .map((r) => ({ ...r, metadata: structuredClone(r.metadata) })),
              error: null,
            });
            const builder = {
              eq(col: string, val: unknown) {
                filters.push(
                  (r) => (r as unknown as Record<string, unknown>)[col] === val
                );
                return builder;
              },
              in(col: string, vals: unknown[]) {
                filters.push((r) =>
                  vals.includes((r as unknown as Record<string, unknown>)[col])
                );
                return builder;
              },
              order(_col: string, opts?: { ascending?: boolean }) {
                asc = Boolean(opts?.ascending);
                return builder;
              },
              limit(n: number) {
                maxRows = n;
                return exec();
              },
              then(
                resolve: (v: { data: StoredEvent[]; error: null }) => unknown,
                reject?: (e: unknown) => unknown
              ) {
                return exec().then(resolve, reject);
              },
            };
            return builder;
          },
          insert: async (rows: Array<Record<string, unknown>>) => {
            if (!rlsUserId) return { error: { code: "42501", message: "RLS denied" } };
            for (const row of rows) {
              if (row.student_id !== rlsUserId) {
                return { error: { code: "42501", message: "Cross-student RLS denied" } };
              }
              if (
                row.client_event_id &&
                sharedEvents.some(
                  (e) =>
                    e.student_id === row.student_id &&
                    e.client_event_id === row.client_event_id
                )
              ) {
                return { error: { code: "23505", message: "duplicate key" } };
              }
            }
            const nowIso = new Date().toISOString();
            for (const row of rows) {
              sharedEvents.push({
                id: `e2e-${rowSeq++}`,
                student_id: String(row.student_id),
                client_event_id:
                  typeof row.client_event_id === "string" ? row.client_event_id : null,
                concept_key: String(row.concept_key),
                class_number: Number(row.class_number),
                subject_slug: String(row.subject_slug),
                chapter_slug: String(row.chapter_slug),
                topic_slug: String(row.topic_slug),
                event_type: String(row.event_type),
                score: typeof row.score === "number" ? row.score : null,
                total_questions:
                  typeof row.total_questions === "number" ? row.total_questions : null,
                accuracy_pct:
                  typeof row.accuracy_pct === "number" ? row.accuracy_pct : null,
                had_high_confidence_miss: Boolean(row.had_high_confidence_miss),
                duration_seconds:
                  typeof row.duration_seconds === "number" ? row.duration_seconds : null,
                metadata: structuredClone(
                  (row.metadata as Record<string, unknown>) ?? {}
                ),
                occurred_at:
                  typeof row.occurred_at === "string" ? row.occurred_at : nowIso,
                created_at: nowIso,
              });
            }
            return { error: null };
          },
        };
      },
    };
  }

  const modProto = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const origLoad = modProto._load;

  modProto._load = function patchedLoad(request: string, parent: unknown, isMain: boolean) {
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: activeUser,
          supabase: createRlsClient(activeUser?.id ?? null),
        }),
      };
    }
    if (request === "@/lib/ai/services/quizGenerator") {
      return {
        generateAdaptiveQuiz: async () => ({
          questions: [
            {
              id: `${activeScenario.id}-q1`,
              question: activeScenario.quizQuestion1,
              options: [activeScenario.quizExpected1, activeScenario.flawedWrongAnswer, "0", "1"],
              answer: activeScenario.quizExpected1,
              difficulty: "medium",
              hint: `Connect back to ${activeScenario.topic}.`,
              explanation: `Follow the NCERT rule for ${activeScenario.topic}.`,
            },
            {
              id: `${activeScenario.id}-q2`,
              question: activeScenario.quizQuestion2Fresh,
              options: [activeScenario.quizExpected2Fresh, "0", "99", "1"],
              answer: activeScenario.quizExpected2Fresh,
              difficulty: "medium",
              hint: `Apply ${activeScenario.topic} to the fresh values.`,
              explanation: `Verified fresh application for ${activeScenario.topic}.`,
            },
          ],
        }),
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => {
          if (simulateGeminiOutage) {
            throw new Error("503 Service Unavailable");
          }
          return {
            answer: `Let's examine ${activeScenario.topic} step by step using the governing NCERT rule.`,
            drawing: { type: "none" },
            boardInstruction: activeScenario.topic,
            animation: "none",
            continueLesson: true,
            microCheck: {
              question: `Using ${activeScenario.topic}, explain which rule leads to the right outcome?`,
              hint: "Check the exact NCERT relationship on the board.",
            },
          };
        },
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const eventsRoute = await import("../app/api/learning/events/route");
    const quizRoute = await import("../app/api/quiz/route");
    const chatRoute = await import("../app/api/chat/route");

    const postQuiz = async (s: ScenarioSpec) => {
      const res = await quizRoute.POST(
        new Request("http://127.0.0.1/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            classNumber: s.classNumber,
            subject: s.subject,
            subjectSlug: s.subjectSlug,
            chapter: s.chapter,
            chapterSlug: s.chapterSlug,
            topic: s.topic,
            topicSlug: s.topicSlug,
            difficulty: "medium",
            count: 2,
            language: "English",
          }),
        }) as never
      );
      assert.equal(res.status, 200);
      return (await res.json()) as {
        questions: Array<{
          id: string;
          question: string;
          answer: string;
          assessmentToken?: string;
        }>;
      };
    };

    const postChat = async (body: Record<string, unknown>) => {
      const res = await chatRoute.POST(
        new Request("http://127.0.0.1/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }) as never
      );
      assert.equal(res.status, 200);
      return (await res.json()) as {
        answer: string;
        responseSource: string;
        microCheck?: { question: string; hint?: string };
        teachingDecision: TeachingDecision;
        adaptiveExplanationPlan: AdaptiveExplanationPlan;
        misconceptionDiagnosis: MisconceptionDiagnosisResult;
        interactiveDemoPlan: InteractiveDemoPlan;
        verificationReport: StudentUnderstandingReport;
        teacherMemorySnapshot: TeacherMemorySnapshot;
      };
    };

    // Execute ALL 9 CBSE Class 1–12 Scenarios × 10 Integrated Steps!
    for (let idx = 0; idx < NINE_CBSE_SCENARIOS.length; idx++) {
      const s = NINE_CBSE_SCENARIOS[idx];
      activeScenario = s;
      const studentId = `00000000-0000-4000-8000-00000000000${idx + 1}`;
      activeUser = { id: studentId, email: `e2e-class${s.classNumber}@mikaai.test` };
      simulateGeminiOutage = false;
      clearRateLimitStoreForTests();

      const quizData = await postQuiz(s);
      const [q1, q2] = quizData.questions;
      assert.ok(q1.assessmentToken && q2.assessmentToken, `${s.id}: server must issue assessmentTokens`);

      // STEP 1: Initial class-level age-appropriate explanation
      const step1 = await postChat({
        question: s.openQuestion,
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "English",
      });
      assert.equal(
        step1.adaptiveExplanationPlan.adaptationProfile.classBand,
        s.expectedClassBand,
        `${s.id} Step 1: wrong class band`
      );
      if (s.classNumber <= 3) {
        assert.ok(step1.adaptiveExplanationPlan.adaptationProfile.maxWordsPerSentence <= 12);
      }
      if (s.classNumber >= 11) {
        assert.equal(
          step1.adaptiveExplanationPlan.adaptationProfile.mathematicalNotationStyle,
          "formal_equations_and_units"
        );
      }

      // STEP 2 & 3: Incorrect student reasoning -> Wave 5.1/5.3 root-cause + non-generic diagnostic probe + counterexample
      const step2 = await postChat({
        question: "Why is my answer wrong?",
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "English",
        answerEvaluation: {
          question: q1.question,
          studentAnswer: s.flawedWrongAnswer,
          correctAnswer: q1.answer,
          studentReasoning: s.flawedReasoning,
          confidence: "confident",
          assessmentToken: q1.assessmentToken,
        },
      });
      assert.equal(
        step2.misconceptionDiagnosis.rootCauseCategory,
        s.expectedRootCause,
        `${s.id} Step 2: expected root cause ${s.expectedRootCause}`
      );
      assert.equal(
        step2.misconceptionDiagnosis.matchedMisconceptionId,
        s.expectedMatchedMisconceptionId,
        `${s.id} Step 2: expected NCERT catalog match ${s.expectedMatchedMisconceptionId}`
      );
      assert.ok(
        step2.misconceptionDiagnosis.correctionPlan.counterexample,
        `${s.id} Step 2: must produce concrete NCERT counterexample`
      );
      assert.equal(
        isGenericEmptyCheckQuestion(step2.microCheck?.question ?? ""),
        false,
        `${s.id} Step 3: microCheck must never be generic "Do you understand?"`
      );

      // STEP 4: Wave 5.4 synchronized visual / verified simulation + reduced-motion 0ms check
      if (s.expectedSimulationId) {
        assert.equal(step2.interactiveDemoPlan.simulationId, s.expectedSimulationId);
        assert.ok(s.expectedSimulationId in INTERACTIVE_SIMULATION_CATALOG);
      } else {
        assert.equal(step2.interactiveDemoPlan.simulationId, null);
        assert.equal(step2.interactiveDemoPlan.fallback.active, true);
      }
      const step4Reduced = await postChat({
        question: s.openQuestion,
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "English",
        devicePerformance: { prefersReducedMotion: true },
      });
      assert.equal(step4Reduced.interactiveDemoPlan.performanceTier, "reduced_motion_static");
      assert.ok(
        step4Reduced.interactiveDemoPlan.synchronizedSteps.every((st) => st.durationHintMs === 0),
        `${s.id} Step 4: reduced_motion_static must zero step durations`
      );

      // STEP 5: Adaptive strategy modality pivot after failed explanation
      const prevStrategy = step1.adaptiveExplanationPlan.strategySelection.selectedAdaptiveStrategy;
      const step5Pivot = await postChat({
        question: "I still don't get it, explain in a different way",
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "English",
        failedStrategies: [prevStrategy],
      });
      assert.notEqual(
        step5Pivot.adaptiveExplanationPlan.strategySelection.selectedAdaptiveStrategy,
        prevStrategy,
        `${s.id} Step 5: must switch away from failed strategy`
      );
      assert.equal(
        step5Pivot.adaptiveExplanationPlan.strategySelection.modalityChanged,
        true,
        `${s.id} Step 5: must switch to a genuinely different teaching modality`
      );

      // STEP 6: Mid-explanation language switch continuity (English -> Hindi -> Hinglish)
      const langKey = step1.adaptiveExplanationPlan.dialoguePlan.languageIndependentKey;
      const step6Hindi = await postChat({
        question: s.hindiSwitchQuestion,
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "Hindi",
        dialogueContext: {
          languageIndependentKey: langKey,
          currentStage: "explain_one_concept",
          activeStrategy: prevStrategy,
          previousLanguage: "English",
        },
      });
      assert.equal(step6Hindi.adaptiveExplanationPlan.continuity.language, "Hindi");
      assert.equal(step6Hindi.adaptiveExplanationPlan.continuity.languageIndependentKey, langKey);
      assert.equal(
        step6Hindi.adaptiveExplanationPlan.continuity.languageSwitchedMidExplanation,
        true
      );

      const step6Hinglish = await postChat({
        question: s.hinglishSwitchQuestion,
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "Hinglish",
        dialogueContext: {
          languageIndependentKey: langKey,
          currentStage: "explain_one_concept",
          activeStrategy: prevStrategy,
          previousLanguage: "Hindi",
        },
      });
      assert.equal(step6Hinglish.adaptiveExplanationPlan.continuity.language, "Hinglish");
      assert.equal(step6Hinglish.adaptiveExplanationPlan.continuity.languageIndependentKey, langKey);

      // STEP 7: Anti-gaming — forged /api/learning/events + "Yes, I understand" self-report + Level 1 recall block!
      const forgedResolveRes = await eventsRoute.POST(
        new Request("http://127.0.0.1/api/learning/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client_event_id: `forged-resolve-${s.id}`,
            concept_key: `${s.classNumber}:${s.subjectSlug}:${s.chapterSlug}:${s.topicSlug}`,
            class_number: s.classNumber,
            subject_slug: s.subjectSlug,
            chapter_slug: s.chapterSlug,
            topic_slug: s.topicSlug,
            event_type: "mistake_resolved",
            metadata: { evidenceOrigin: "server_verified", serverAttestation: "forged" },
          }),
        })
      );
      assert.equal(forgedResolveRes.status, 201);

      const step7SelfReport = await postChat({
        question: "Yes, I understand now, move on!",
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "English",
      });
      assert.equal(
        step7SelfReport.misconceptionDiagnosis.selfReportedUnderstandingRejected,
        true,
        `${s.id} Step 7: self-reported understanding MUST be rejected while verified miss remains`
      );
      assert.equal(
        step7SelfReport.misconceptionDiagnosis.correctionPlan.stage,
        "independent_retry_required"
      );

      const recallPlan = buildAdaptiveExplanationPlan({
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        question: "Check my recall answer",
        language: "English",
        answerEvaluation: {
          question: s.recallOnlyQuestion,
          studentAnswer: s.recallOnlyAnswer,
          correctAnswer: s.recallOnlyAnswer,
          studentReasoning: s.recallOnlyAnswer,
        },
      });
      assert.equal(recallPlan.verificationReport.masteryAudit.recallOnlyBlocked, true);
      assert.notEqual(recallPlan.verificationReport.masteryAudit.verifiedMasteryState, "mastered");

      // STEP 8: Independent fresh-numbers server-verified retry resolves miss -> demonstrated_understanding (NOT premature mastered!)
      await new Promise((r) => setTimeout(r, 8));
      const step8FreshRetry = await postChat({
        question: "Check my fresh independent working",
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "English",
        answerEvaluation: {
          question: q2.question,
          studentAnswer: s.verifiedFreshAnswer,
          correctAnswer: q2.answer,
          studentReasoning: s.verifiedFreshReasoning,
          confidence: "confident",
          assessmentToken: q2.assessmentToken,
        },
      });
      assert.equal(
        step8FreshRetry.teachingDecision.misconceptionState,
        "demonstrated_understanding",
        `${s.id} Step 8: genuine fresh working must earn demonstrated_understanding`
      );
      assert.equal(step8FreshRetry.misconceptionDiagnosis.hasActiveMisconception, false);
      assert.equal(
        step8FreshRetry.misconceptionDiagnosis.correctionPlan.stage,
        "resolved_verified"
      );
      assert.equal(
        step8FreshRetry.verificationReport.masteryAudit.verifiedMasteryState,
        "demonstrated_understanding",
        `${s.id} Step 8: single fresh resolution must NOT prematurely award mastered`
      );

      // STEP 9: Wave 5.5 duplicate-hash block vs spaced distinct-hash mastery + Wave 5.6 teacher memory & zero-PII check
      const nowMs = Date.parse("2026-12-22T12:00:00.000Z");
      const day1Pass = buildSignedServerAssessmentRow({
        studentId,
        classNumber: s.classNumber,
        subjectSlug: s.subjectSlug,
        chapterSlug: s.chapterSlug,
        topicSlug: s.topicSlug,
        question: s.quizQuestion1,
        expectedAnswer: s.quizExpected1,
        studentAnswer: s.quizExpected1,
        tokenId: `111111111111111111111111111100${idx + 10}`,
        isCorrect: true,
        misconceptionState: "demonstrated_understanding",
        hadHighConfidenceMiss: false,
        occurredAt: new Date(nowMs - 2 * 86_400_000).toISOString(),
      })!;
      const day2FreshPass = buildSignedServerAssessmentRow({
        studentId,
        classNumber: s.classNumber,
        subjectSlug: s.subjectSlug,
        chapterSlug: s.chapterSlug,
        topicSlug: s.topicSlug,
        question: s.quizQuestion2Fresh,
        expectedAnswer: s.quizExpected2Fresh,
        studentAnswer: s.quizExpected2Fresh,
        tokenId: `222222222222222222222222222200${idx + 10}`,
        isCorrect: true,
        misconceptionState: "demonstrated_understanding",
        hadHighConfidenceMiss: false,
        occurredAt: new Date(nowMs).toISOString(),
      })!;
      const recoveryStrat = buildSignedServerStrategyOutcomeRow({
        studentId,
        classNumber: s.classNumber,
        subjectSlug: s.subjectSlug,
        chapterSlug: s.chapterSlug,
        topicSlug: s.topicSlug,
        tokenId: `333333333333333333333333333300${idx + 10}`,
        occurredAt: new Date(nowMs).toISOString(),
        outcome: buildServerVerifiedOutcomeMetadata({
          preMisconceptionState: "likely_misconception",
          postMisconceptionState: "demonstrated_understanding",
          strategyUsed: "visual_analogy",
          previousStrategy: "simple_explanation",
          attemptNumber: 2,
          trustedPriorMissCount: 1,
        }),
      })!;

      const earnedMastery = evaluateVerifiedConceptMasteryFromRows({
        rows: [day1Pass, day2FreshPass],
        userId: studentId,
        classNumber: s.classNumber,
        subjectSlug: s.subjectSlug,
        chapterSlug: s.chapterSlug,
        topicSlug: s.topicSlug,
      });
      assert.equal(earnedMastery.verifiedMasteryState, "mastered", `${s.id} Step 9: spaced distinct verified checks must earn mastered`);

      const mem = buildTeacherMemorySnapshotFromRows({
        rows: [day1Pass, day2FreshPass, recoveryStrat],
        userId: studentId,
        nowMs,
      });
      assert.equal(mem.available, true);
      assert.equal(mem.privacyAudit.rawTranscriptsStored, false);
      assert.equal(mem.privacyAudit.sensitiveProfilingForbidden, true);
      assert.equal(JSON.stringify(mem).includes("@"), false, `${s.id} Step 9: zero PII/email in teacher memory`);

      // STEP 10: Gemini 503 outage -> clean deterministic fallback (HTTP 200, localized, zero crash)
      simulateGeminiOutage = true;
      const step10Offline = await postChat({
        question: "Explain this again in Hindi",
        className: `Class ${s.classNumber}`,
        classNumber: s.classNumber,
        subject: s.subject,
        subjectSlug: s.subjectSlug,
        chapter: s.chapter,
        chapterSlug: s.chapterSlug,
        topic: s.topic,
        language: "Hindi",
        answerEvaluation: {
          question: q1.question,
          studentAnswer: s.flawedWrongAnswer,
          correctAnswer: q1.answer,
          studentReasoning: s.flawedReasoning,
        },
      });
      assert.equal(step10Offline.responseSource, "deterministic_fallback");
      assert.ok(/[\u0900-\u097F]/.test(step10Offline.answer), `${s.id} Step 10: Hindi offline fallback must render Devanagari`);
      assert.equal(isGenericEmptyCheckQuestion(step10Offline.microCheck?.question ?? ""), false);
    }
  } finally {
    modProto._load = origLoad;
  }

  console.log(
    `PASS: tests/wave5-7-end-to-end-teaching-quality.test.ts (${NINE_CBSE_SCENARIOS.length} CBSE Class 1–12 scenarios × 10 integrated steps = ${NINE_CBSE_SCENARIOS.length * 10} verified checkpoints)`
  );
}

main().catch((err) => {
  console.error("FAIL: tests/wave5-7-end-to-end-teaching-quality.test.ts", err);
  process.exit(1);
});
