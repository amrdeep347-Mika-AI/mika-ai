import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import { NextRequest } from "next/server";

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "anon-test-key";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "service-role-test-key";
process.env.GEMINI_API_KEY ||= "gemini-test-key";
process.env.DEMO_SESSION_SECRET ||= "demo-signing-test-secret";

import type { Lesson } from "../src/lib/ai/types";
import { lessonPrompt } from "../src/lib/ai/prompts/lesson";
import {
  repairAndValidateLesson,
  validateLessonQuality,
} from "../src/lib/ai/validation/lessonQuality";
import {
  detectSpeechLanguage,
  isSpeechSynthesisAvailable,
  pickPreferredVoice,
} from "../src/lib/speech/speak";
import { getClassroomCurriculumContext } from "../src/lib/curriculum/curriculumLookup";

function buildValidLesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    title: "Coulomb's Law and Electrostatic Force",
    welcomeMessage: "Welcome to Class 12 Physics! Let us uncover how point charges push and pull each other.",
    lessonHook: "Why do dry paper bits cling strongly when brought close to a charged comb?",
    learningObjective:
      "Apply Coulomb's inverse-square law in scalar and vector forms to solve electrostatic force problems.",
    difficulty: "Senior Secondary • Board Level",
    classNumber: 12,
    subject: "Physics",
    bookName: "NCERT Physics Class 12 Part I",
    chapter: "Electric Charges and Fields",
    topic: "Coulomb's Law",
    introduction:
      "Imagine combing dry hair and watching tiny paper bits jump up! Why does that invisible pull get dramatically stronger when the comb moves closer? That distance rule is governed by Coulomb's Law.",
    introductionDetails: {
      title: "Why Distance Shapes Electric Force",
      content:
        "Before calculating electric fields and potentials, we must quantify the exact pairwise force between two stationary point charges.",
    },
    teachingSteps: [
      {
        title: "Meaning of Electrostatic Force",
        boardInstruction: "Draw two point charges q1 and q2 separated by distance r.",
        boardContent: "F proportional to |q1 * q2| / r^2",
        teacherSpeech:
          "Look at charges q1 and q2 placed r meters apart. Notice how force grows with charge and drops sharply with distance squared.",
        animation: "highlight",
        duration: 6,
        question: "What happens to the electrostatic force when distance doubles?",
        options: [
          "It doubles",
          "It halves",
          "It becomes one-fourth",
          "It stays the same",
        ],
        correctAnswer: "It becomes one-fourth",
        celebration: "Spot on! Doubling r reduces force by a factor of 4.",
      },
      {
        title: "Role of Medium and Permittivity",
        boardInstruction: "Write the proportionality constant k = 1 / (4 pi epsilon0).",
        boardContent: "k = 9 x 10^9 N m^2 C^-2",
        teacherSpeech:
          "In free space we use epsilon zero, giving k equal to nine times ten to the power nine newton meter squared per coulomb squared.",
        animation: "draw",
        duration: 6,
        question: "What is the approximate value of k in vacuum?",
        options: [
          "9 x 10^9 N m^2 C^-2",
          "6.67 x 10^-11",
          "3 x 10^8 m/s",
          "1.6 x 10^-19 C",
        ],
        correctAnswer: "9 x 10^9 N m^2 C^-2",
        celebration: "Correct! You know the exact SI value of k.",
      },
      {
        title: "Scalar Calculation Pattern",
        boardInstruction: "Substitute q1 = 2 uC, q2 = 3 uC, r = 0.3 m.",
        boardContent: "F = 9e9 * (2e-6 * 3e-6) / 0.09 = 0.6 N",
        teacherSpeech:
          "Always convert microcoulombs into coulombs and centimeters into meters before multiplying.",
        animation: "highlight",
        duration: 6,
        question: "Which unit must charge be converted into for SI Coulomb formula?",
        options: ["Coulomb (C)", "Volt (V)", "Ampere (A)", "Watt (W)"],
        correctAnswer: "Coulomb (C)",
        celebration: "Yes! SI units prevent power-of-ten errors.",
      },
      {
        title: "Vector Form and Action-Reaction",
        boardInstruction: "Draw F12 = -F21 along unit vector r12.",
        boardContent: "F_21 = k q1 q2 r_hat_12 / r^2",
        teacherSpeech:
          "Charge one pushes charge two with exactly the same magnitude that charge two pushes back on charge one.",
        animation: "arrow",
        duration: 6,
        question: "How are F12 and F21 related?",
        options: [
          "F12 = F21",
          "F12 = -F21",
          "F12 = 2 F21",
          "They are perpendicular",
        ],
        correctAnswer: "F12 = -F21",
        celebration: "Exactly right — equal in magnitude, opposite in direction!",
      },
      {
        title: "Principle of Superposition",
        boardInstruction: "Draw net vector F_net = F_1 + F_2 + ...",
        boardContent: "F_net = Sigma F_i",
        teacherSpeech:
          "Adding a third charge never weakens the pair force between the first two charges; vectors simply add up.",
        animation: "draw",
        duration: 6,
        question: "How do multiple electrostatic forces combine on one charge?",
        options: [
          "Scalar sum only",
          "Vector sum",
          "Product of magnitudes",
          "Maximum force only",
        ],
        correctAnswer: "Vector sum",
        celebration: "Great! Forces always combine vectorially.",
      },
      {
        title: "Common Board Exam Edge Cases",
        boardInstruction: "Contrast point charges vs extended irregular conductors.",
        boardContent: "Valid for stationary point charges",
        teacherSpeech:
          "Watch out in board exams: only stationary point charges follow the direct formula without integration.",
        animation: "circle",
        duration: 6,
        question: "When does simple Coulomb point-charge formula directly apply?",
        options: [
          "Stationary point charges",
          "Fast relativistic beams",
          "Nuclear short-range mesons",
          "Magnetic poles",
        ],
        correctAnswer: "Stationary point charges",
        celebration: "Mastery unlocked! Ready for examples and quiz.",
      },
    ],
    explanation: [
      {
        id: "exp-1",
        title: "Inverse-Square Dependence",
        explanation: "Force varies inversely as the square of distance r between point charges.",
        teachingMode: "explain",
      },
      {
        id: "exp-2",
        title: "Medium Effect (Dielectric Constant)",
        explanation: "A dielectric medium reduces electrostatic force by relative permittivity K.",
        teachingMode: "analogy",
      },
      {
        id: "exp-3",
        title: "Superposition Principle",
        explanation: "Individual pairwise forces remain unaffected and add vectorially.",
        teachingMode: "step_by_step",
      },
    ],
    examples: [
      "Two charges +2 uC and +4 uC separated by 0.2 m in air repel with force 1.8 N.",
      "Tripling separation reduces the electrostatic force to F / 9.",
      "Placing identical charges in glycerin reduces force compared to air.",
      "Doubling one charge magnitude doubles the mutual electrostatic force.",
      "A test charge at the midpoint between two equal positive charges feels zero net force.",
    ],
    detailedExamples: [
      {
        id: "ex-1",
        title: "Force Between Equal Microcoulomb Charges",
        question: "Calculate force between +1 uC and +2 uC separated by 3 m in air.",
        solutionSteps: [
          "Substitute k = 9 x 10^9 and charges in SI units.",
          "Divide by 3^2 = 9 to get F = 2 x 10^-3 N.",
        ],
        finalAnswer: "2 x 10^-3 N (repulsive)",
        explanation: "Converted microcoulombs directly to coulombs before substituting.",
      },
      {
        id: "ex-2",
        title: "Effect of Water Dielectric",
        question: "If those charges sit in a medium of K = 80, find the force.",
        solutionSteps: [
          "Divide vacuum force by dielectric constant 80.",
          "0.002 / 80 = 2.5 x 10^-5 N.",
        ],
        finalAnswer: "2.5 x 10^-5 N",
        explanation: "Polarized medium molecules oppose the external electric field.",
      },
      {
        id: "ex-3",
        title: "Zero Net Force Equilibrium",
        question: "Where between +q and +4q at separation L is net force zero?",
        solutionSteps: [
          "Equate magnitudes and take square roots: (L - x) = 2x.",
          "Solve 3x = L so x = L/3 from +q.",
        ],
        finalAnswer: "x = L/3 from +q",
        explanation: "Null point lies closer to the smaller charge magnitude.",
      },
    ],
    commonMistakes: [
      {
        id: "cm-1",
        mistake: "Forgetting to convert cm to meters",
        whyItIsWrong: "SI Coulomb constant k uses meters and coulombs.",
        correctApproach: "Always express distance r in meters before squaring.",
      },
      {
        id: "cm-2",
        mistake: "Putting charge signs inside scalar magnitude",
        whyItIsWrong: "Sign conventions can confuse attractive vs repulsive magnitude.",
        correctApproach: "Compute |F| cleanly and assign direction using attraction/repulsion.",
      },
      {
        id: "cm-3",
        mistake: "Assuming a third charge alters pair interaction",
        whyItIsWrong: "Pairwise forces are independent in electrostatics.",
        correctApproach: "Apply vector superposition over all individual pairs.",
      },
    ],
    summary:
      "Coulomb's law quantifies electrostatic interaction using charge magnitudes, inverse-square separation, permittivity, and vector superposition.",
    keyPoints: [
      "F = k |q1 q2| / r^2",
      "Forces form an action-reaction pair",
      "Dielectric medium reduces force by factor K",
      "Multiple forces add vectorially",
      "k = 9 x 10^9 N m^2 C^-2 in free space",
    ],
    keyTakeaways: [
      "Convert all values to SI units first.",
      "Double check inverse-square scaling.",
      "Apply vector addition for 3+ charges.",
      "Use permittivity epsilon for medium calculations.",
      "Check symmetry for equilibrium points.",
    ],
    quiz: [
      {
        question: "SI unit of permittivity epsilon0 is:",
        options: ["C^2 N^-1 m^-2", "N m^2 C^-2", "N C^-1", "J C^-1"],
        answer: "C^2 N^-1 m^-2",
      },
      {
        question: "When separation halves, electrostatic force:",
        options: ["Becomes 4x", "Becomes 2x", "Halves", "Becomes 1/4"],
        answer: "Becomes 4x",
      },
      {
        question: "Two charges +3 uC and -3 uC experience force that is:",
        options: ["Attractive", "Repulsive", "Zero", "Perpendicular"],
        answer: "Attractive",
      },
      {
        question: "Which rule combines forces from multiple point charges?",
        options: ["Superposition", "Ohm's Law", "Faraday's Law", "Pascal's Law"],
        answer: "Superposition",
      },
      {
        question: "Coulomb force acts along:",
        options: [
          "Line joining the charges",
          "Perpendicular bisector",
          "Tangent to equipotential",
          "Random direction",
        ],
        answer: "Line joining the charges",
      },
    ],
    practice: [
      {
        id: "pr-1",
        type: "multiple_choice",
        difficulty: "easy",
        question: "If force is F at r, what is force at 2r?",
        options: ["F/4", "F/2", "2F", "4F"],
        correctAnswer: "F/4",
        explanation: "Inverse-square rule.",
      },
      {
        id: "pr-2",
        type: "multiple_choice",
        difficulty: "medium",
        question: "A medium with K=4 changes force F_air to:",
        options: ["F_air/4", "4F_air", "F_air/2", "F_air"],
        correctAnswer: "F_air/4",
        explanation: "Force scales inversely with dielectric constant K.",
      },
      {
        id: "pr-3",
        type: "multiple_choice",
        difficulty: "hard",
        question: "Null point between q and 9q separated by d is at distance:",
        options: ["d/4 from q", "d/3 from q", "d/2 from q", "3d/4 from q"],
        correctAnswer: "d/4 from q",
        explanation: "x / (d - x) = 1 / 3 => 4x = d.",
      },
    ],
    masteryCheck: [
      {
        id: "mc-1",
        type: "multiple_choice",
        difficulty: "medium",
        question: "Why must test charge q0 be vanishingly small?",
        options: [
          "So it does not disturb source charges",
          "To make velocity infinite",
          "Because charges must cancel",
          "To eliminate permittivity",
        ],
        correctAnswer: "So it does not disturb source charges",
        explanation: "Large test charges induce redistribution.",
      },
      {
        id: "mc-2",
        type: "multiple_choice",
        difficulty: "hard",
        question: "Ratio of gravitational to electrostatic force between protons depends on:",
        options: [
          "Fundamental constants only",
          "Separation squared",
          "Temperature",
          "Dielectric velocity",
        ],
        correctAnswer: "Fundamental constants only",
        explanation: "Both follow 1/r^2 so r cancels.",
      },
      {
        id: "mc-3",
        type: "multiple_choice",
        difficulty: "hard",
        question: "Dielectric constant of a metal conductor is modeled as:",
        options: ["Infinity", "Zero", "One", "Negative one"],
        correctAnswer: "Infinity",
        explanation: "Internal static electric field in conductor cancels completely.",
      },
    ],
    homework: [
      "Derive vector form of Coulomb's law from position vectors r1 and r2.",
      "Solve 3 NCERT numericals converting cm and microcoulombs to SI units.",
      "Sketch equilibrium position between two unlike charges on a number line.",
    ],
    completionMessage: "Well done mastering Coulomb's Law!",
    goodbyeMessage: "Next up: Electric Field Lines!",
    estimatedMinutes: 14,
    ...overrides,
  };
}

function runPromptAdaptationTests() {
  const ctx12 = getClassroomCurriculumContext({
    classNumber: 12,
    subject: "physics",
    chapter: "electric-charges-and-fields",
    topic: "Coulomb's Law",
  });
  assert.ok(ctx12.chapterTopics.length >= 1, "Class 12 Physics context should expose chapterTopics");

  const prompt12 = lessonPrompt(
    "12",
    "Physics",
    "Electric Charges and Fields",
    "Coulomb's Law",
    "English",
    ctx12
  );
  assert.match(prompt12, /Senior Secondary Class 11–12 CBSE Rigor/);
  assert.match(prompt12, /Chapter Subtopic Roadmap/);

  const prompt1 = lessonPrompt(
    "1",
    "Mathematics",
    "Shapes and Space",
    "Identifying Shapes",
    "Hindi"
  );
  assert.match(prompt1, /Foundational Class 1–2/);
  assert.match(prompt1, /Devanagari script/);
}

function runQualityValidatorTests() {
  const valid = buildValidLesson();
  const res = repairAndValidateLesson(valid, {
    classNumber: 12,
    subject: "Physics",
    topic: "Coulomb's Law",
    language: "English",
  });
  assert.equal(res.report.valid, true, `Expected valid lesson, issues: ${res.report.issues.join("; ")}`);
  assert.ok(res.report.score >= 95, `Expected high quality score, got ${res.report.score}`);

  // Repair deterministic letter/whitespace answers ("A)" -> exact option string)
  const messy = buildValidLesson();
  messy.quiz[0].answer = "A)";
  messy.teachingSteps[0].correctAnswer = "  it becomes one-fourth ";
  const repaired = repairAndValidateLesson(messy, { classNumber: 12, language: "English" });
  assert.equal(repaired.report.valid, true);
  assert.equal(repaired.lesson.quiz[0].answer, "C^2 N^-1 m^-2");
  assert.equal(repaired.lesson.teachingSteps[0].correctAnswer, "It becomes one-fourth");

  // Reject missing Devanagari in Hindi mode & shallow steps
  const shallowHindi = buildValidLesson({
    teachingSteps: buildValidLesson().teachingSteps.slice(0, 3),
    detailedExamples: buildValidLesson().detailedExamples.slice(0, 1),
  });
  const hindiReport = validateLessonQuality(shallowHindi, {
    classNumber: 12,
    language: "Hindi",
  });
  assert.equal(hindiReport.valid, false);
  assert.ok(
    hindiReport.issues.some((i) => i.includes("Devanagari")),
    "Missing Devanagari must fail Hindi quality validation"
  );
  assert.ok(
    hindiReport.issues.some((i) => i.includes("at least 6 teachingSteps")),
    "Shallow step count must fail quality validation"
  );
}

function runSpeechHelperTests() {
  assert.equal(detectSpeechLanguage("नमस्ते छात्रों, आज हम बल सीखेंगे।", "en-IN"), "hi-IN");
  assert.equal(detectSpeechLanguage("Let us compute F = ma today.", "en-IN"), "en-IN");
  assert.equal(detectSpeechLanguage("Chalo aaj Coulomb's law samajhte hain.", "hi-IN"), "hi-IN");

  const mockVoices = [
    { name: "Microsoft David - English (United States)", lang: "en-US" },
    { name: "Microsoft Ravi - English (India)", lang: "en-IN" },
    { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" },
    { name: "Microsoft Swara Online (Natural) - Hindi (India)", lang: "hi-IN" },
  ] as unknown as SpeechSynthesisVoice[];

  const enPicked = pickPreferredVoice(mockVoices, "en-IN");
  assert.equal(enPicked?.name, "Microsoft Neerja Online (Natural) - English (India)");

  const hiPicked = pickPreferredVoice(mockVoices, "hi-IN");
  assert.equal(hiPicked?.name, "Microsoft Swara Online (Natural) - Hindi (India)");

  assert.equal(pickPreferredVoice([], "hi-IN"), undefined);
  assert.equal(isSpeechSynthesisAvailable(), false);
}

function collectAppRoutes(appRoot: string): { staticRoutes: Set<string>; dynamicPrefixes: RegExp[] } {
  const staticRoutes = new Set<string>();
  const dynamicPrefixes: RegExp[] = [];

  function walk(dir: string, segs: string[]) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name.startsWith("(") && entry.name.endsWith(")")) {
          walk(path.join(dir, entry.name), segs);
        } else {
          walk(path.join(dir, entry.name), [...segs, entry.name]);
        }
      } else if (entry.name === "page.tsx" || entry.name === "page.ts") {
        const routePath = "/" + segs.join("/");
        if (segs.some((s) => s.startsWith("[") && s.endsWith("]"))) {
          const pattern =
            "^/" +
            segs
              .map((s) => (s.startsWith("[") && s.endsWith("]") ? "[^/]+" : s))
              .join("/") +
            "$";
          dynamicPrefixes.push(new RegExp(pattern));
        } else {
          staticRoutes.add(routePath === "/" ? "/" : routePath);
        }
      }
    }
  }

  walk(appRoot, []);
  return { staticRoutes, dynamicPrefixes };
}

function runRouteInventoryTest() {
  const repoRoot = process.cwd();
  const { staticRoutes, dynamicPrefixes } = collectAppRoutes(path.join(repoRoot, "app"));

  for (const required of [
    "/",
    "/login",
    "/signup",
    "/dashboard",
    "/onboarding",
    "/try-mika",
    "/boards",
    "/reset-password",
    "/pricing",
    "/about",
    "/contact",
    "/help",
    "/privacy",
    "/terms",
    "/refund-policy",
  ]) {
    assert.ok(staticRoutes.has(required), `Missing required route ${required}`);
  }

  const sourceFiles: string[] = [];
  function scan(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scan(full);
      else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        sourceFiles.push(full);
      }
    }
  }
  scan(path.join(repoRoot, "app"));
  scan(path.join(repoRoot, "src"));

  const linkRegex = /(?:href=|router\.push\()\s*["'](\/[^"'`?#]*)/g;
  const unresolved: string[] = [];

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, "utf8");
    let match: RegExpExecArray | null;
    while ((match = linkRegex.exec(content)) !== null) {
      const target = match[1];
      if (target.startsWith("/api/") || target === "/_") continue;
      if (target.includes(".")) continue;
      const clean = target.length > 1 && target.endsWith("/") ? target.slice(0, -1) : target;
      const matchesStatic = staticRoutes.has(clean);
      const matchesDynamic = dynamicPrefixes.some((re) => re.test(clean));
      if (!matchesStatic && !matchesDynamic) {
        unresolved.push(`${path.relative(repoRoot, file)} -> ${target}`);
      }
    }
  }

  assert.deepEqual(unresolved, [], `Found broken internal links: ${unresolved.join(", ")}`);
}

async function runTranslationAndApiRouteTests() {
  const englishLesson = buildValidLesson();
  const hindiTranslated: Lesson = {
    ...englishLesson,
    title: "कूलॉम का नियम और स्थिरवैद्युत बल",
    introduction:
      "जब सूखे बालों में कंघी करके कागज के छोटे टुकड़ों के पास ले जाते हैं तो वे क्यों खिंचते हैं? यही दूरी का नियम कूलॉम का नियम समझाता है।",
    teachingSteps: englishLesson.teachingSteps.map((step, idx) => ({
      ...step,
      title: `चरण ${idx + 1}: ${step.title}`,
      teacherSpeech: `आइए समझते हैं चरण ${idx + 1}: ${step.teacherSpeech}`,
    })),
  };

  let storedMock: Lesson | null = null;
  let savedCalls = 0;
  let geminiCalls = 0;
  let mockUserId: string | null = null;
  let mockDemoTopics: string[] | null = null;

  const moduleAny = Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  };
  const originalLoad = moduleAny._load;

  moduleAny._load = function patchedLoad(
    request: string,
    parent: unknown,
    isMain: boolean
  ) {
    if (request === "@/lib/db/lessons") {
      return {
        getStoredLesson: async () => storedMock,
        saveLesson: async () => {
          savedCalls += 1;
        },
      };
    }
    if (request === "@/lib/ai/provider") {
      return {
        generateStructuredGeminiJson: async () => {
          geminiCalls += 1;
          return hindiTranslated;
        },
      };
    }
    if (request === "@/lib/supabase/server") {
      return {
        getAuthenticatedUser: async () => ({
          user: mockUserId ? { id: mockUserId } : null,
          supabase: null,
        }),
      };
    }
    if (request === "@/lib/security/demoSession") {
      return {
        MAX_DEMO_TOPICS: 3,
        readDemoSessionFromCookies: async () =>
          mockDemoTopics
            ? { topics: mockDemoTopics, iat: Date.now(), exp: Date.now() + 60_000 }
            : null,
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // Load dynamically inside mocked module scope
    const { translateLessonPreservingStructure } = await import(
      "../src/lib/ai/services/lessonTranslator"
    );
    const { POST: translatePost } = await import("../app/api/lesson/translate/route");

    // 1. Fresh translation preserves step & quiz array counts and saves cache
    const freshRes = await translateLessonPreservingStructure({
      classNumber: 12,
      subject: "physics",
      chapter: "electric-charges-and-fields",
      topic: "coulombs-law",
      targetLanguage: "Hindi",
      sourceLesson: englishLesson,
    });
    assert.equal(freshRes.cacheHit, false);
    assert.equal(geminiCalls, 1);
    assert.equal(savedCalls, 1);
    assert.equal(freshRes.lesson.teachingSteps.length, englishLesson.teachingSteps.length);
    assert.equal(freshRes.lesson.quiz.length, englishLesson.quiz.length);

    // 2. Stored step-aligned translation returns instant cacheHit without Gemini call
    storedMock = hindiTranslated;
    const cachedRes = await translateLessonPreservingStructure({
      classNumber: 12,
      subject: "physics",
      chapter: "electric-charges-and-fields",
      topic: "coulombs-law",
      targetLanguage: "Hindi",
      sourceLesson: englishLesson,
    });
    assert.equal(cachedRes.cacheHit, true);
    assert.equal(geminiCalls, 1, "Cached translation should skip Gemini call");

    // 3. Unauthenticated request without demo cookie returns 401
    const unauthReq = new NextRequest("http://localhost/api/lesson/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classNumber: 12,
        subject: "Physics",
        chapter: "Electric Charges and Fields",
        topic: "Coulomb's Law",
        targetLanguage: "Hindi",
        sourceLesson: englishLesson,
      }),
    });
    const unauthRes = await translatePost(unauthReq);
    assert.equal(unauthRes.status, 401);

    // 4. Demo cookie mismatch returns 401; matching Class 12 demo cookie succeeds
    mockDemoTopics = ["physics:electric-charges-and-fields:coulombs-law"];
    const demoMismatchReq = new NextRequest("http://localhost/api/lesson/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classNumber: 12,
        subject: "Physics",
        chapter: "Electric Charges and Fields",
        topic: "Electric Dipole",
        subjectSlug: "physics",
        chapterSlug: "electric-charges-and-fields",
        topicSlug: "electric-dipole",
        demo: true,
        targetLanguage: "Hindi",
        sourceLesson: englishLesson,
      }),
    });
    const demoMismatchRes = await translatePost(demoMismatchReq);
    assert.equal(demoMismatchRes.status, 401);

    const demo12Req = new NextRequest("http://localhost/api/lesson/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classNumber: 12,
        subject: "Physics",
        chapter: "Electric Charges and Fields",
        topic: "Coulomb's Law",
        subjectSlug: "physics",
        chapterSlug: "electric-charges-and-fields",
        topicSlug: "coulombs-law",
        demo: true,
        targetLanguage: "Hindi",
        sourceLesson: englishLesson,
      }),
    });
    const demo12Res = await translatePost(demo12Req);
    assert.equal(demo12Res.status, 200);

    // 5. Authorized Class 6 demo session succeeds without error and keeps step count
    mockDemoTopics = ["mathematics:patterns-in-mathematics:what-is-mathematics"];
    const demo6Lesson = { ...englishLesson, classNumber: 6 };
    const demo6Req = new NextRequest("http://localhost/api/lesson/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classNumber: 6,
        subject: "Mathematics",
        chapter: "Patterns in Mathematics",
        topic: "What is Mathematics?",
        subjectSlug: "mathematics",
        chapterSlug: "patterns-in-mathematics",
        topicSlug: "what-is-mathematics",
        demo: true,
        targetLanguage: "Hindi",
        sourceLesson: demo6Lesson,
      }),
    });
    const demo6Res = await translatePost(demo6Req);
    assert.equal(demo6Res.status, 200);
    const demo6Body = (await demo6Res.json()) as {
      lesson: Lesson;
      cacheHit: boolean;
      targetLanguage: string;
    };
    assert.equal(demo6Body.targetLanguage, "Hindi");
    assert.equal(demo6Body.lesson.teachingSteps.length, demo6Lesson.teachingSteps.length);

    // 6. Authenticated user invalid payload returns 400
    mockUserId = "student-translate-1";
    const badReq = new NextRequest("http://localhost/api/lesson/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classNumber: 99,
        subject: "",
        targetLanguage: "French",
      }),
    });
    const badRes = await translatePost(badReq);
    assert.equal(badRes.status, 400);
  } finally {
    moduleAny._load = originalLoad;
  }
}

async function main() {
  runPromptAdaptationTests();
  runQualityValidatorTests();
  runSpeechHelperTests();
  runRouteInventoryTest();
  await runTranslationAndApiRouteTests();

  console.log("lesson-quality-and-switch tests: PASS (prompts, validator, speech, routes, translation API)");
}

void main();
