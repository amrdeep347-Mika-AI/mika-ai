import type { StudentProgressRecord } from "@/lib/db/progress";
import type { SavedMistakeItem } from "@/lib/dashboard/learningTracker";

export interface PrerequisiteLink {
  id: string;
  conceptLabel: string;
  classNumber: number;
  subjectSlug: string;
  subjectName: string;
  chapterSlug: string;
  chapterName: string;
  pedagogicalBasis: string;
  href: string;
}

export interface DetectedPrerequisiteGap {
  prerequisite: PrerequisiteLink;
  status: "unverified" | "weak" | "demonstrated";
  evidenceDetail: string;
  recordedAccuracyPct: number | null;
}

interface PrerequisiteRule {
  targetClass: number;
  targetSubjectSlug: string;
  targetChapterMatcher: RegExp;
  prerequisites: Array<Omit<PrerequisiteLink, "id" | "href">>;
}

/**
 * Curated, educationally grounded NCERT prerequisite dependencies across Classes 1–12.
 * Every chapterSlug maps to a real verified NCERT/Supabase chapter route.
 */
const NCERT_PREREQUISITE_RULES: readonly PrerequisiteRule[] = [
  // Class 6 Mathematics: Fractions
  {
    targetClass: 6,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /fraction/i,
    prerequisites: [
      {
        conceptLabel: "Early Fractions & Equal Parts",
        classNumber: 5,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "fractions-2",
        chapterName: "Fractions",
        pedagogicalBasis:
          "Understanding equal shares of a whole in Class 5 prepares students for Class 6 fractional units, equivalence, and comparison.",
      },
      {
        conceptLabel: "Sharing and Measuring Equal Groups",
        classNumber: 4,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "sharing-and-measuring-5",
        chapterName: "Sharing and Measuring",
        pedagogicalBasis:
          "Fair sharing and equal-group division underpin why denominators represent the number of equal parts.",
      },
    ],
  },
  // Class 7 Mathematics: Algebraic Expressions / Finding the Unknown
  {
    targetClass: 7,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /expressions-using-letter-numbers|finding-the-unknown/i,
    prerequisites: [
      {
        conceptLabel: "Arithmetic Expressions & Order of Operations",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "arithmetic-expressions-2",
        chapterName: "Arithmetic Expressions",
        pedagogicalBasis:
          "Evaluating numeric expressions and grouping terms cleanly is required before substituting letter-numbers (variables).",
      },
      {
        conceptLabel: "Negative Numbers & Integer Operations",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "operations-with-integers-10",
        chapterName: "Operations with Integers",
        pedagogicalBasis:
          "Sign rules for adding, subtracting, and multiplying integers directly govern simplifying algebraic terms.",
      },
      {
        conceptLabel: "Number Patterns & General Rules",
        classNumber: 6,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "patterns-in-mathematics",
        chapterName: "Patterns in Mathematics",
        pedagogicalBasis:
          "Recognizing general number patterns motivates representing unknowns with algebraic letters.",
      },
    ],
  },
  // Class 8 Mathematics: Algebra Play / Distributivity / Equations
  {
    targetClass: 8,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /algebra-play|we-distribute/i,
    prerequisites: [
      {
        conceptLabel: "Variables & Letter-Numbers",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "expressions-using-letter-numbers-4",
        chapterName: "Expressions using Letter-Numbers",
        pedagogicalBasis:
          "Combining like terms and reading algebraic notation in Class 7 is foundational for Class 8 algebraic manipulation.",
      },
      {
        conceptLabel: "Equality & Solving for the Unknown",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "finding-the-unknown-15",
        chapterName: "Finding the Unknown",
        pedagogicalBasis:
          "Balancing both sides of an equation underlies every linear equation and algebraic identity.",
      },
      {
        conceptLabel: "Negative Numbers & Integer Signs",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "operations-with-integers-10",
        chapterName: "Operations with Integers",
        pedagogicalBasis:
          "Sign errors during transposition and distribution commonly stem from integer sign gaps.",
      },
      {
        conceptLabel: "Working with Fractions",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "working-with-fractions-8",
        chapterName: "Working with Fractions",
        pedagogicalBasis:
          "Fractional coefficients and clearing denominators require fluency with fraction operations.",
      },
    ],
  },
  // Class 8 Mathematics: Proportional Reasoning / Fractions in Disguise
  {
    targetClass: 8,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /proportional-reasoning|fractions-in-disguise/i,
    prerequisites: [
      {
        conceptLabel: "Operations with Fractions",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "working-with-fractions-8",
        chapterName: "Working with Fractions",
        pedagogicalBasis:
          "Ratios, percentages, and proportions directly extend equivalent fractions.",
      },
      {
        conceptLabel: "Decimals & Place Value",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "a-peek-beyond-the-point-3",
        chapterName: "A Peek Beyond the Point",
        pedagogicalBasis:
          "Converting between fractions, decimals, and percentages depends on decimal place-value fluency.",
      },
    ],
  },
  // Class 9 Mathematics: Polynomials & Linear Equations
  {
    targetClass: 9,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /polynomials|linear-equations/i,
    prerequisites: [
      {
        conceptLabel: "Algebraic Expressions & Identities",
        classNumber: 8,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "algebra-play-13",
        chapterName: "Algebra Play",
        pedagogicalBasis:
          "Polynomial factorization and degrees extend Class 8 algebraic identities.",
      },
      {
        conceptLabel: "Distributive Property & Products",
        classNumber: 8,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "we-distribute-yet-things-multiply-6",
        chapterName: "We Distribute, Yet Things Multiply",
        pedagogicalBasis:
          "Expanding and factoring binomials builds directly on distributivity.",
      },
      {
        conceptLabel: "Negative Numbers & Integer Operations",
        classNumber: 7,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "operations-with-integers-10",
        chapterName: "Operations with Integers",
        pedagogicalBasis:
          "Evaluating polynomial values at negative inputs relies on integer exponent and sign rules.",
      },
    ],
  },
  // Class 10 Mathematics: Quadratic Equations & Pair of Linear Equations
  {
    targetClass: 10,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /quadratic-equations|pair-of-linear-equations/i,
    prerequisites: [
      {
        conceptLabel: "Polynomials & Splitting the Middle Term",
        classNumber: 9,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "polynomials-2",
        chapterName: "Polynomials",
        pedagogicalBasis:
          "Finding roots of quadratic equations builds directly on Class 9 polynomial zeroes and factorization.",
      },
      {
        conceptLabel: "Linear Equations in Two Variables",
        classNumber: 9,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "linear-equations-in-two-variables-4",
        chapterName: "Linear Equations in Two Variables",
        pedagogicalBasis:
          "Understanding single linear graphs and solution pairs is essential before solving simultaneous pairs.",
      },
      {
        conceptLabel: "Square Roots & Number Systems",
        classNumber: 9,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "number-systems-1",
        chapterName: "Number Systems",
        pedagogicalBasis:
          "Discriminant evaluation and irrational roots require comfort with radicals and real numbers.",
      },
    ],
  },
  // Class 10 Mathematics: Trigonometry
  {
    targetClass: 10,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /trigonometry/i,
    prerequisites: [
      {
        conceptLabel: "Pythagoras Theorem & Right Triangles",
        classNumber: 8,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "the-baudhayana-pythagoras-theorem-9",
        chapterName: "The Baudhayana-Pythagoras Theorem",
        pedagogicalBasis:
          "Trigonometric identities and missing-side computations rely on the right-triangle hypotenuse theorem.",
      },
      {
        conceptLabel: "Similar Triangles & Side Ratios",
        classNumber: 10,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "triangles-6",
        chapterName: "Triangles",
        pedagogicalBasis:
          "Why sin/cos/tan depend only on the angle follows directly from triangle similarity.",
      },
    ],
  },
  // Class 10 Science: Electricity
  {
    targetClass: 10,
    targetSubjectSlug: "science",
    targetChapterMatcher: /electricity/i,
    prerequisites: [
      {
        conceptLabel: "Heating & Magnetic Effects of Current",
        classNumber: 8,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "electricity-magnetic-and-heating-effects-4",
        chapterName: "Electricity: Magnetic and Heating Effects",
        pedagogicalBasis:
          "Qualitative circuit behavior in Class 8 bridges directly into Ohm's Law and Joule heating in Class 10.",
      },
      {
        conceptLabel: "Electric Circuits & Components",
        classNumber: 7,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "electricity-circuits-and-their-components-3",
        chapterName: "Electricity: Circuits and their Components",
        pedagogicalBasis:
          "Closed circuits, switches, and conductors are the foundation of series/parallel circuit diagrams.",
      },
    ],
  },
  // Class 10 Science: Light Reflection & Refraction
  {
    targetClass: 10,
    targetSubjectSlug: "science",
    targetChapterMatcher: /light-reflection/i,
    prerequisites: [
      {
        conceptLabel: "Mirrors & Lenses Basics",
        classNumber: 8,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "light-mirrors-and-lenses-10",
        chapterName: "Light: Mirrors and Lenses",
        pedagogicalBasis:
          "Real vs virtual image behavior introduced in Class 8 prepares students for mirror/lens sign conventions.",
      },
    ],
  },
  // Class 11 Mathematics: Limits and Derivatives
  {
    targetClass: 11,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /limits-and-derivatives/i,
    prerequisites: [
      {
        conceptLabel: "Relations and Functions",
        classNumber: 11,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "relations-and-functions-2",
        chapterName: "Relations and Functions",
        pedagogicalBasis:
          "Domain, range, and function notation are prerequisites for evaluating limits and rates of change.",
      },
      {
        conceptLabel: "Trigonometric Functions",
        classNumber: 11,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "trigonometric-functions-3",
        chapterName: "Trigonometric Functions",
        pedagogicalBasis:
          "Standard trigonometric limits and derivatives require radian measure and trig identities.",
      },
    ],
  },
  // Class 12 Mathematics: Integrals / Continuity & Differentiability
  {
    targetClass: 12,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /integrals|continuity-and-differentiability|differential-equations/i,
    prerequisites: [
      {
        conceptLabel: "Limits and Derivatives",
        classNumber: 11,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "limits-and-derivatives-12",
        chapterName: "Limits and Derivatives",
        pedagogicalBasis:
          "Differentiation rules from Class 11 are directly inverted in Class 12 integration and differential equations.",
      },
      {
        conceptLabel: "Trigonometric Functions",
        classNumber: 11,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "trigonometric-functions-3",
        chapterName: "Trigonometric Functions",
        pedagogicalBasis:
          "Trigonometric substitutions and identities appear throughout calculus derivations.",
      },
    ],
  },
  // Class 12 Physics: Electrostatics & Current Electricity
  {
    targetClass: 12,
    targetSubjectSlug: "physics",
    targetChapterMatcher: /electric-charges|electrostatic-potential|current-electricity/i,
    prerequisites: [
      {
        conceptLabel: "Ohm's Law, Circuits & Electrical Power",
        classNumber: 10,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "electricity-11",
        chapterName: "Electricity",
        pedagogicalBasis:
          "Class 10 circuit laws and charge/current definitions build into Class 12 drift velocity, Kirchhoff's rules, and electrostatics.",
      },
      {
        conceptLabel: "Vectors & Motion in a Plane",
        classNumber: 11,
        subjectSlug: "physics",
        subjectName: "Physics",
        chapterSlug: "motion-in-a-plane-3",
        chapterName: "Motion in a Plane",
        pedagogicalBasis:
          "Electric field superposition and dipole torque require 2D/3D vector addition and resolution.",
      },
      {
        conceptLabel: "Work, Energy and Potential Energy",
        classNumber: 11,
        subjectSlug: "physics",
        subjectName: "Physics",
        chapterSlug: "work-energy-and-power-5",
        chapterName: "Work, Energy and Power",
        pedagogicalBasis:
          "Electrostatic potential directly generalizes conservative force work-energy principles.",
      },
    ],
  },
  // Class 12 Physics: Ray & Wave Optics
  {
    targetClass: 12,
    targetSubjectSlug: "physics",
    targetChapterMatcher: /ray-optics|wave-optics/i,
    prerequisites: [
      {
        conceptLabel: "Light: Reflection and Refraction",
        classNumber: 10,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "light-reflection-and-refraction-9",
        chapterName: "Light - Reflection and Refraction",
        pedagogicalBasis:
          "Snell's law, mirror formula, and spherical lens ray tracing directly scale into optical instruments and wave optics.",
      },
      {
        conceptLabel: "Waves & Superposition",
        classNumber: 11,
        subjectSlug: "physics",
        subjectName: "Physics",
        chapterSlug: "waves-14",
        chapterName: "Waves",
        pedagogicalBasis:
          "Interference and diffraction in Class 12 extend Class 11 wave superposition and phase difference.",
      },
    ],
  },
  // Class 3–5 Primary Mathematics Foundations
  {
    targetClass: 4,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /sharing-and-measuring|equal-groups|division/i,
    prerequisites: [
      {
        conceptLabel: "Multiplication & Equal Groups",
        classNumber: 3,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "fun-with-give-and-take",
        chapterName: "Fun with Give and Take",
        pedagogicalBasis:
          "Fluency with repeated addition and subtraction prepares learners for equal-group sharing and early division.",
      },
    ],
  },
  {
    targetClass: 5,
    targetSubjectSlug: "mathematics",
    targetChapterMatcher: /fraction/i,
    prerequisites: [
      {
        conceptLabel: "Sharing and Measuring Equal Parts",
        classNumber: 4,
        subjectSlug: "mathematics",
        subjectName: "Mathematics",
        chapterSlug: "sharing-and-measuring-5",
        chapterName: "Sharing and Measuring",
        pedagogicalBasis:
          "Splitting wholes into equal shares builds intuition for numerators and denominators in Class 5.",
      },
    ],
  },
  // Class 9–10 Biology & Chemistry Foundations
  {
    targetClass: 10,
    targetSubjectSlug: "science",
    targetChapterMatcher: /chemical-reactions|acids-bases|metals-and-non-metals|carbon/i,
    prerequisites: [
      {
        conceptLabel: "Atoms, Molecules & Valency",
        classNumber: 9,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "atoms-and-molecules-3",
        chapterName: "Atoms and Molecules",
        pedagogicalBasis:
          "Chemical formula writing and balancing equations depend directly on Class 9 valency and atomic mass concepts.",
      },
    ],
  },
  {
    targetClass: 10,
    targetSubjectSlug: "science",
    targetChapterMatcher: /life-processes|control-and-coordination|heredity/i,
    prerequisites: [
      {
        conceptLabel: "The Fundamental Unit of Life (Cell)",
        classNumber: 9,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "the-fundamental-unit-of-life-5",
        chapterName: "The Fundamental Unit of Life",
        pedagogicalBasis:
          "Understanding cellular organelles, diffusion, and osmosis underpins nutrition, respiration, and heredity.",
      },
    ],
  },
  {
    targetClass: 12,
    targetSubjectSlug: "biology",
    targetChapterMatcher: /principles-of-inheritance|molecular-basis|biotechnology/i,
    prerequisites: [
      {
        conceptLabel: "Cell Cycle and Cell Division",
        classNumber: 11,
        subjectSlug: "biology",
        subjectName: "Biology",
        chapterSlug: "cell-cycle-and-cell-division-10",
        chapterName: "Cell Cycle and Cell Division",
        pedagogicalBasis:
          "Meiosis, crossing over, and chromosome segregation directly explain Mendelian ratios and DNA replication.",
      },
    ],
  },
  {
    targetClass: 11,
    targetSubjectSlug: "physics",
    targetChapterMatcher: /laws-of-motion|work-energy|gravitation|rotational/i,
    prerequisites: [
      {
        conceptLabel: "Motion, Force and Laws of Motion",
        classNumber: 9,
        subjectSlug: "science",
        subjectName: "Science",
        chapterSlug: "force-and-laws-of-motion-8",
        chapterName: "Force and Laws of Motion",
        pedagogicalBasis:
          "Newton's three laws, inertia, and momentum conservation in Class 9 scale into Class 11 vector mechanics.",
      },
    ],
  },
  // Class 12 Chemistry: Electrochemistry & Chemical Kinetics
  {
    targetClass: 12,
    targetSubjectSlug: "chemistry",
    targetChapterMatcher: /electrochemistry|chemical-kinetics/i,
    prerequisites: [
      {
        conceptLabel: "Redox Reactions & Oxidation Numbers",
        classNumber: 11,
        subjectSlug: "chemistry",
        subjectName: "Chemistry",
        chapterSlug: "redox-reactions-7",
        chapterName: "Redox Reactions",
        pedagogicalBasis:
          "Balancing half-cell reactions and electrode potentials builds directly on Class 11 redox principles.",
      },
      {
        conceptLabel: "Chemical Equilibrium & Gibbs Energy",
        classNumber: 11,
        subjectSlug: "chemistry",
        subjectName: "Chemistry",
        chapterSlug: "equilibrium-6",
        chapterName: "Equilibrium",
        pedagogicalBasis:
          "The Nernst equation and reaction quotient derive from equilibrium constants.",
      },
    ],
  },
];

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

export function resolvePrerequisitesForChapter(params: {
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  chapterName?: string;
  boardSlug?: string;
}): PrerequisiteLink[] {
  const board = params.boardSlug || "cbse";
  const subj = norm(params.subjectSlug);
  const targetStr = `${params.chapterSlug} ${params.chapterName ?? ""}`;

  const matchedRules = NCERT_PREREQUISITE_RULES.filter(
    (rule) =>
      rule.targetClass === params.classNumber &&
      (rule.targetSubjectSlug === subj ||
        (subj.startsWith("mathematics") && rule.targetSubjectSlug === "mathematics")) &&
      rule.targetChapterMatcher.test(targetStr)
  );

  const seen = new Set<string>();
  const results: PrerequisiteLink[] = [];
  for (const rule of matchedRules) {
    for (const p of rule.prerequisites) {
      const id = `prereq-${p.classNumber}-${p.subjectSlug}-${p.chapterSlug}`;
      if (seen.has(id)) continue;
      seen.add(id);
      results.push({
        ...p,
        id,
        href: `/boards/${board}/classes/${p.classNumber}/subjects/${p.subjectSlug}/chapters/${p.chapterSlug}`,
      });
    }
  }

  return results;
}

/**
 * Evaluates verified NCERT prerequisites against real student progress and mistakes.
 * Never invents mastery or gaps without matching student evidence.
 */
export function detectPrerequisiteGaps(params: {
  classNumber: number;
  subjectSlug: string;
  chapterSlug: string;
  chapterName?: string;
  boardSlug?: string;
  progress: StudentProgressRecord[];
  mistakeBank?: SavedMistakeItem[];
}): DetectedPrerequisiteGap[] {
  const prereqs = resolvePrerequisitesForChapter(params);
  if (prereqs.length === 0) return [];

  const mistakes = params.mistakeBank ?? [];

  return prereqs.map((prereq) => {
    const targetClass = String(prereq.classNumber);
    const targetSubjName = norm(prereq.subjectName);
    const targetSubjSlug = norm(prereq.subjectSlug);
    const targetChName = norm(prereq.chapterName);
    const targetChSlug = norm(prereq.chapterSlug);

    // Require explicit, exact normalized class, subject, and chapter identity (no missing-field wildcards or substrings)
    const matchingRows = params.progress.filter((row) => {
      const rowClass = norm(row.class_id);
      const rowSubj = norm(row.subject_id);
      const rowCh = norm(row.chapter_id);
      if (!rowClass || !rowSubj || !rowCh) return false;
      const classOk = rowClass === targetClass;
      const subjOk = rowSubj === targetSubjName || rowSubj === targetSubjSlug;
      const chOk = rowCh === targetChName || rowCh === targetChSlug;
      return classOk && subjOk && chOk;
    });

    const relatedMistakes = mistakes.filter(
      (m) =>
        m.classNumber === prereq.classNumber &&
        (norm(m.subjectSlug) === targetSubjSlug || norm(m.subjectName) === targetSubjName) &&
        norm(m.chapterSlug) === targetChSlug
    );

    if (matchingRows.length === 0) {
      if (relatedMistakes.length > 0) {
        return {
          prerequisite: prereq,
          status: "weak",
          recordedAccuracyPct: null,
          evidenceDetail: `Has ${relatedMistakes.length} unresolved mistake(s) from Class ${prereq.classNumber} ${prereq.chapterName} — strengthen this foundation before advancing.`,
        };
      }
      return {
        prerequisite: prereq,
        status: "unverified",
        recordedAccuracyPct: null,
        evidenceDetail: `Not yet recorded in your Class ${prereq.classNumber} progress — worth a quick refresher if this chapter feels tricky.`,
      };
    }

    // Question-weighted accuracy across deduplicated latest graded attempts per topic
    const latestGradedByTopic = new Map<string, StudentProgressRecord>();
    for (const r of matchingRows) {
      if (!r.total_questions || r.total_questions <= 0) continue;
      const tKey = norm(r.topic_id || r.lesson_title || r.id);
      const prev = latestGradedByTopic.get(tKey);
      if (
        !prev ||
        (Date.parse(r.completed_at ?? "") || 0) >= (Date.parse(prev.completed_at ?? "") || 0)
      ) {
        latestGradedByTopic.set(tKey, r);
      }
    }

    let totalScore = 0;
    let totalQuestions = 0;
    for (const r of latestGradedByTopic.values()) {
      const q = Math.max(0, Number(r.total_questions || 0));
      const s = Math.max(0, Math.min(q, Number(r.score || 0)));
      totalScore += s;
      totalQuestions += q;
    }

    const weightedPct =
      totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : null;

    if ((weightedPct !== null && weightedPct < 70) || relatedMistakes.length > 0) {
      return {
        prerequisite: prereq,
        status: "weak",
        recordedAccuracyPct: weightedPct,
        evidenceDetail:
          weightedPct !== null
            ? `Earlier weighted accuracy was ${weightedPct}% (${totalScore}/${totalQuestions}) in Class ${prereq.classNumber} ${prereq.chapterName}. Strengthening this foundation will make the current chapter much easier.`
            : `Has ${relatedMistakes.length} unresolved mistake(s) from Class ${prereq.classNumber} ${prereq.chapterName}.`,
      };
    }

    // Zero-question, ungraded completion rows must NEVER count as demonstrated understanding
    if (weightedPct === null) {
      return {
        prerequisite: prereq,
        status: "unverified",
        recordedAccuracyPct: null,
        evidenceDetail: `Completed in Class ${prereq.classNumber} ${prereq.chapterName} without graded assessment evidence — take a quick check to verify this foundation.`,
      };
    }

    return {
      prerequisite: prereq,
      status: "demonstrated",
      recordedAccuracyPct: weightedPct,
      evidenceDetail: `Demonstrated (${weightedPct}% weighted accuracy across ${totalQuestions} questions in Class ${prereq.classNumber} ${prereq.chapterName}).`,
    };
  });
}
