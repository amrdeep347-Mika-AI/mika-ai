import type { LessonLanguage } from "@/lib/curriculum/normalize";
import {
  misconceptionKnowledgeEntrySchema,
  type MisconceptionKnowledgeEntry,
  type TrilingualText,
} from "./misconceptionSchemas";

/**
 * Wave 5.3 — Curated CBSE/NCERT Misconception Knowledge Library (Classes 1–12).
 *
 * Covers Mathematics, Physics, Chemistry, Biology, English, Hindi, and Social
 * Science with NCERT-accurate conceptual models, trilingual (English, Devanagari
 * Hindi, Hinglish) reasoning detectors, concrete counterexamples, focused
 * diagnostic probes, fresh-numbers independent retry prompts, and strictly
 * verified `INTERACTIVE_SIMULATION_CATALOG` IDs.
 */

export interface MisconceptionCatalogEntry extends MisconceptionKnowledgeEntry {
  /** Trilingual regex detectors matching explicit flawed student reasoning (EN / HI / Hinglish). */
  incorrectReasoningPatterns: ReadonlyArray<RegExp>;
}

const RAW_ENTRIES: ReadonlyArray<MisconceptionCatalogEntry> = [
  // ===========================================================================
  // MATHEMATICS (CLASSES 1–12)
  // ===========================================================================
  {
    id: "math-place-value-digit-concatenation",
    classRange: [1, 4],
    subjectSlug: "mathematics",
    chapterSlugs: ["numbers", "counting", "place-value", "tens-and-ones"],
    topicKeywords: ["place value", "tens", "ones", "hundreds", "expanded form", "दहाई", "इकाई", "स्थानीय मान"],
    concept: "Place Value & Positional Grouping",
    prerequisiteConcept: "Class 1–2 Bundling Groups of 10 Objects",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Concatenating expanded place-value terms literally (writing 20 + 3 as 203 instead of 23, or 100 + 2 as 1002).",
    correctConceptualModel:
      "Each digit's position (ones, tens, hundreds) carries its place value; 2 tens and 3 ones means 20 + 3 = 23, not placing 20 next to 3.",
    counterexample: {
      English:
        "If you have 2 bundles of 10 pencils (20) and 3 loose pencils, counting on gives 21, 22, 23 — never 203 pencils!",
      Hindi:
        "यदि आपके पास 10-10 पेंसिलों के 2 बंडल (20) और 3 खुली पेंसिलें हैं, तो गिनने पर 21, 22, 23 मिलती हैं — 203 नहीं!",
      Hinglish:
        "Agar aapke paas 10 pencils ke 2 bundles (20) aur 3 loose pencils hain, toh total 21, 22, 23 hoga — 203 kabhi nahi!",
    },
    diagnosticQuestion: {
      English: "In the number 23, how many groups of ten does the digit 2 stand for?",
      Hindi: "संख्या 23 में अंक 2 कितने दहाई के समूह (10 के बंडल) दिखाता है?",
      Hinglish: "Number 23 mein digit 2 kitne tens (10 ke bundles) dikhata hai?",
    },
    independentRetryPrompt: {
      English: "Now try a fresh one: write the number made of 4 tens and 6 ones, and explain why.",
      Hindi: "अब एक नया प्रयास करें: 4 दहाई और 6 इकाई से कौन-सी संख्या बनती है, और क्यों?",
      Hinglish: "Ab ek naya try kijiye: 4 tens aur 6 ones se kaunsa number banta hai, aur kyun?",
    },
    correctiveStrategy: "visual_analogy",
    recommendedSimulationId: null,
    ncertSourceRef: "NCERT Joyful Mathematics Classes 1–3 (Tens and Ones / Place Value)",
    incorrectReasoningPatterns: [
      /(?:\b(?:20\s*\+\s*3\s*=\s*203|100\s*\+\s*2\s*=\s*1002|put\s+20\s+and\s+3\s+together\s+(?:to\s+get|makes?)\s+203|wrote\s+20\s+then\s+3)\b|(?:20\s*और\s*3\s*मिलाकर\s*203|20\s*के\s*आगे\s*3\s*लिख)|\b(?:20\s+ke\s+aage\s+3\s+likh|20\s+aur\s+3\s+milakar\s+203)\b)/i,
    ],
  },
  {
    id: "math-subtraction-smaller-from-larger",
    classRange: [2, 5],
    subjectSlug: "mathematics",
    chapterSlugs: ["subtraction", "give-and-take", "addition-and-subtraction"],
    topicKeywords: ["subtract", "borrow", "regroup", "minus", "घटाव", "हासिल", "उधार"],
    concept: "Subtraction with Regrouping (Borrowing)",
    prerequisiteConcept: "Class 2 Place Value (1 Ten = 10 Ones)",
    defaultRootCause: "procedural_error",
    commonMisconception:
      "Subtracting the smaller digit from the larger digit in each column regardless of order (computing 42 − 17 as 35 by doing 7 − 2 = 5).",
    correctConceptualModel:
      "In subtraction, order matters: when the top ones digit is smaller than the bottom digit, regroup 1 ten into 10 ones before subtracting.",
    counterexample: {
      English:
        "Check 42 − 17 by adding back: if the answer were 35, then 35 + 17 would be 52 — not 42! Regrouping 42 as 30 + 12 gives 12 − 7 = 5 and 30 − 10 = 20, so 25 (and 25 + 17 = 42).",
      Hindi:
        "जोड़कर जाँचिए: यदि 42 − 17 = 35 होता, तो 35 + 17 = 52 बनता, 42 नहीं! 42 को 3 दहाई + 12 इकाई में बदलें: 12 − 7 = 5 और 30 − 10 = 20, यानी 25।",
      Hinglish:
        "Add karke check kijiye: agar 42 − 17 = 35 hota, toh 35 + 17 = 52 ban jata, 42 nahi! 42 ko 3 tens + 12 ones mein regroup karke 12 − 7 = 5 aur 30 − 10 = 20, yani 25 milta hai.",
    },
    diagnosticQuestion: {
      English: "In 42 − 17, why can't we simply swap 2 − 7 into 7 − 2 in the ones column?",
      Hindi: "42 − 17 में इकाई के स्थान पर हम 2 − 7 को बदलकर 7 − 2 क्यों नहीं कर सकते?",
      Hinglish: "42 − 17 mein ones place par hum 2 − 7 ko ulta karke 7 − 2 kyun nahi kar sakte?",
    },
    independentRetryPrompt: {
      English: "Try a fresh subtraction: compute 53 − 28 using regrouping and check your result by adding back.",
      Hindi: "अब एक नया प्रश्न हल करें: पुनर्समूहन (उधार) से 53 − 28 निकालिए और जोड़कर जाँचिए।",
      Hinglish: "Ab naya solve kijiye: regrouping se 53 − 28 nikaliye aur wapas add karke verify kijiye.",
    },
    correctiveStrategy: "step_by_step_scaffolding",
    recommendedSimulationId: null,
    ncertSourceRef: "NCERT Math-Magic / Maths Mela Classes 2–4 (Subtraction with Regrouping)",
    incorrectReasoningPatterns: [
      /(?:\b(?:7\s*-\s*2\s*=\s*5|subtract(?:ed)?\s+(?:the\s+)?smaller\s+digit\s+from\s+(?:the\s+)?(?:larger|bigger)|did\s+bottom\s+minus\s+top|flipped\s+2\s*-\s*7)\b|(?:बड़े\s*अंक\s*में\s*से\s*छोटा\s*घटा|नीचे\s*वाले\s*में\s*से\s*ऊपर\s*वाला)|\b(?:bade\s+digit\s+se\s+chhota\s+ghata|niche\s+wale\s+se\s+upar\s+wala\s+minus)\b)/i,
    ],
  },
  {
    id: "math-fractions-bigger-denominator",
    classRange: [4, 8],
    subjectSlug: "mathematics",
    chapterSlugs: ["fractions", "parts-and-wholes", "rational-numbers"],
    topicKeywords: ["fraction", "denominator", "numerator", "1/2", "1/4", "comparing fractions", "भिन्न", "हर", "अंश"],
    concept: "Inverse Relationship Between Denominator and Unit-Fraction Size",
    prerequisiteConcept: "Class 4 Equal Partitioning of a Whole",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Assuming a larger denominator produces a larger fraction (thinking 1/4 > 1/2 because 4 > 2).",
    correctConceptualModel:
      "For equal wholes and the same numerator, a larger denominator cuts the whole into MORE equal pieces, making each piece SMALLER (so 1/2 > 1/4).",
    counterexample: {
      English:
        "Imagine sharing 1 roti equally among 4 friends (1/4 each) versus sharing the same 1 roti between 2 friends (1/2 each). More friends means smaller slices — so 1/4 is smaller than 1/2!",
      Hindi:
        "सोचिए एक रोटी को 4 दोस्तों में बराबर बाँटें (1/4 हिस्सा) या उसी रोटी को 2 दोस्तों में बाँटें (1/2 हिस्सा)। ज़्यादा हिस्से करने पर हर टुकड़ा छोटा हो जाता है — इसलिए 1/4, 1/2 से छोटा है!",
      Hinglish:
        "Sochiye 1 roti ko 4 doston mein equal baantein (1/4 each) vs 2 doston mein (1/2 each). Zyada pieces karne par har slice chhota hota hai — isliye 1/4, 1/2 se chhota hai!",
    },
    diagnosticQuestion: {
      English: "If the same chocolate bar is cut into 6 equal pieces instead of 3 equal pieces, what happens to the size of 1 piece?",
      Hindi: "यदि एक ही चॉकलेट बार को 3 के बजाय 6 बराबर टुकड़ों में काटा जाए, तो 1 टुकड़े का आकार बड़ा होगा या छोटा?",
      Hinglish: "Agar same chocolate bar ko 3 ke bajay 6 equal pieces mein kaatein, toh 1 piece bada hoga ya chhota?",
    },
    independentRetryPrompt: {
      English: "Try a fresh pair: which fraction is larger, 1/3 or 1/6? Explain using equal parts of one whole.",
      Hindi: "अब नया जोड़ा जाँचें: 1/3 और 1/6 में कौन-सा भिन्न बड़ा है? एक पूरे के बराबर हिस्सों से कारण बताएँ।",
      Hinglish: "Ab ek fresh pair try kijiye: 1/3 aur 1/6 mein kaunsa fraction bada hai? Equal parts ke hisaab se explain kijiye.",
    },
    correctiveStrategy: "visual_analogy",
    recommendedSimulationId: "math-fractions",
    ncertSourceRef: "NCERT Class 5 Parts and Wholes; Class 6 Ganita Prakash Ch. 7 Fractions",
    incorrectReasoningPatterns: [
      /(?:\b(?:bigger|larger|greater)\s+denominator\s+(?:means|is|makes|gives)\s+(?:a\s+)?(?:bigger|larger|greater)\b|\b(?:4|6|8|10)\s*(?:is|>)\s*(?:bigger|larger|greater)\s+than\s+(?:2|3|4|5)\s*(?:so|therefore|hence)\s*(?:1\/(?:4|6|8|10)|it is (?:bigger|larger))\b|(?:बड़ा\s*हर|हर\s*बड़ा).*(?:बड़ा\s*(?:भिन्न|हिस्सा|टुकड़ा)|ज़्यादा\s*बड़ा)|(?:4|6|8|10).*(?:2|3|4|5)\s*से\s*बड़ा.*(?:1\/(?:4|6|8|10)|बड़ा\s*(?:भिन्न|हिस्सा|टुकड़ा))|\b(?:bada\s+denominator|denominator\s+bada|har\s+bada).*(?:bada\s+(?:fraction|hissa|tukda|slice)|zyada\s+bada)\b|\b(?:4|6|8|10).*(?:2|3|4|5)\s+se\s+bada.*(?:1\/(?:4|6|8|10)|bada\s+(?:fraction|hissa|tukda))\b)/i,
    ],
  },
  {
    id: "math-fractions-add-denominators",
    classRange: [5, 8],
    subjectSlug: "mathematics",
    chapterSlugs: ["fractions", "rational-numbers"],
    topicKeywords: ["add fraction", "unlike fractions", "common denominator", "lcm", "भिन्न जोड़"],
    concept: "Adding Unlike Fractions via Common Denominator",
    prerequisiteConcept: "Class 5–6 Equivalent Fractions & Common Multiples",
    defaultRootCause: "procedural_error",
    commonMisconception:
      "Adding numerators together and denominators together directly (e.g., 1/2 + 1/3 = 2/5).",
    correctConceptualModel:
      "You can only add pieces of the same size: convert to a common denominator first (1/2 = 3/6 and 1/3 = 2/6, so 3/6 + 2/6 = 5/6).",
    counterexample: {
      English:
        "Look at 1/2 + 1/2: adding denominators would give 2/4, which is still just 1/2 — even though two halves obviously make 1 whole!",
      Hindi:
        "1/2 + 1/2 को देखिए: यदि हरों को जोड़ दें तो 2/4 (यानी फिर से 1/2) मिलेगा — जबकि दो आधे मिलकर साफ तौर पर 1 पूरा बनाते हैं!",
      Hinglish:
        "1/2 + 1/2 ko dekhiye: agar denominators ko add karein toh 2/4 (phir se 1/2) aayega — jabki do aadhe milkar 1 whole banate hain!",
    },
    diagnosticQuestion: {
      English: "Before adding 1/2 and 1/3, what common piece size (common denominator) lets both fractions match?",
      Hindi: "1/2 और 1/3 को जोड़ने से पहले दोनों को किस समान हर (common denominator) में बदलना चाहिए?",
      Hinglish: "1/2 aur 1/3 ko add karne se pehle dono ko kis common denominator mein convert karna hoga?",
    },
    independentRetryPrompt: {
      English: "Try a fresh sum: calculate 1/4 + 1/2 by converting to a common denominator first.",
      Hindi: "अब नया जोड़ हल करें: समान हर बनाकर 1/4 + 1/2 का मान निकालिए।",
      Hinglish: "Ab ek fresh sum try kijiye: pehle common denominator banakar 1/4 + 1/2 calculate kijiye.",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "math-fractions",
    ncertSourceRef: "NCERT Class 6 Fractions; Class 7 Fractions and Decimals",
    incorrectReasoningPatterns: [
      /(?:\badd(?:ed|ing)?\s+(?:both\s+)?(?:the\s+)?denominators?\b|\bdenominator\s*\+\s*denominator\b|\b1\/2\s*\+\s*1\/3\s*=\s*2\/5\b|(?:दोनों\s*हर(?:ों)?|नीचे\s*वाले\s*(?:अंक|नंबर|हर))\s*(?:को\s*)?जोड़|\b(?:dono\s+denominators?|niche\s+wale\s+(?:number|har))\s*(?:ko\s*)?(?:jod|add)\b)/i,
    ],
  },
  {
    id: "math-decimals-longer-is-larger",
    classRange: [5, 7],
    subjectSlug: "mathematics",
    chapterSlugs: ["decimals", "tenths-and-hundredths", "fractions-and-decimals"],
    topicKeywords: ["decimal", "tenths", "hundredths", "0.5", "0.25", "दशमलव", "दशांश"],
    concept: "Decimal Place-Value Comparison",
    prerequisiteConcept: "Class 5 Tenths (1/10) and Hundredths (1/100)",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Comparing decimal parts like whole numbers — assuming 0.25 > 0.5 because 25 > 5.",
    correctConceptualModel:
      "Compare decimals from left to right by place value: 0.5 = 0.50 (5 tenths = 50 hundredths), which is greater than 0.25 (2 tenths and 5 hundredths).",
    counterexample: {
      English:
        "Think in rupees and paise: ₹0.5 is ₹0.50 (50 paise), while ₹0.25 is only 25 paise. Clearly 50 paise > 25 paise!",
      Hindi:
        "रुपये-पैसे में सोचिए: ₹0.5 का मतलब ₹0.50 (50 पैसे) है, जबकि ₹0.25 केवल 25 पैसे है। साफ है 50 पैसे > 25 पैसे!",
      Hinglish:
        "Rupees-paise mein sochiye: ₹0.5 ka matlab ₹0.50 (50 paise) hai, jabki ₹0.25 sirf 25 paise hai. Clearly 50 paise > 25 paise!",
    },
    diagnosticQuestion: {
      English: "How many hundredths (paise out of 100) are in 0.5 compared to 0.25?",
      Hindi: "0.5 में कुल कितने शतांश (100 में से पैसे) हैं और 0.25 में कितने?",
      Hinglish: "0.5 mein kitne hundredths (paise) hote hain aur 0.25 mein kitne?",
    },
    independentRetryPrompt: {
      English: "Now compare a fresh pair: which is greater, 0.4 or 0.38? Explain using tenths and hundredths.",
      Hindi: "अब नया जोड़ा जाँचें: 0.4 और 0.38 में कौन बड़ा है? दशांश और शतांश से कारण बताएँ।",
      Hinglish: "Ab fresh pair compare kijiye: 0.4 aur 0.38 mein kaun bada hai? Tenths aur hundredths se explain kijiye.",
    },
    correctiveStrategy: "real_world_application",
    recommendedSimulationId: null,
    ncertSourceRef: "NCERT Class 5 Tenths and Hundredths; Class 6–7 Decimals",
    incorrectReasoningPatterns: [
      /(?:\b(?:25\s*(?:>|is\s+(?:bigger|greater|larger)\s+than)\s*5.*0\.25|more\s+digits?\s+after\s+(?:the\s+)?decimal\s+(?:means|is)\s+(?:bigger|larger)|0\.25\s*>\s*0\.5)\b|(?:25.*5\s*से\s*बड़ा.*0\.25|दशमलव\s*के\s*बाद\s*(?:ज़्यादा|अधिक)\s*अंक.*बड़ा)|\b(?:25.*5\s+se\s+bada.*0\.25|decimal\s+ke\s+baad\s+zyada\s+digits?\s+bada)\b)/i,
    ],
  },
  {
    id: "math-perimeter-area-swap",
    classRange: [5, 9],
    subjectSlug: "mathematics",
    chapterSlugs: ["perimeter", "area", "mensuration"],
    topicKeywords: ["perimeter", "area", "rectangle", "square", "boundary", "परिमाप", "क्षेत्रफल"],
    concept: "Distinguishing Boundary Perimeter from Interior Area",
    prerequisiteConcept: "Class 4–5 Boundary Length vs. Covering Surface with Unit Squares",
    defaultRootCause: "misapplied_formula",
    commonMisconception:
      "Using Area = L × W when asked for Perimeter, or using Perimeter = 2(L + W) when asked for Area.",
    correctConceptualModel:
      "Perimeter measures the 1D distance AROUND the outer boundary (sum of all sides = 2(L + W) in units), whereas Area measures the 2D space INSIDE (L × W in square units).",
    counterexample: {
      English:
        "A 1 m × 10 m narrow garden path has Area = 10 m², yet needs 1 + 10 + 1 + 10 = 22 m of fencing around its border — multiplying L × W gives the grass inside, not the fence around!",
      Hindi:
        "1 m × 10 m के पतले बगीचे का क्षेत्रफल 10 m² है, पर चारों ओर बाड़ (परिमाप) 1 + 10 + 1 + 10 = 22 m चाहिए — L × W अंदर की जगह बताता है, बाहरी बाड़ नहीं!",
      Hinglish:
        "1 m × 10 m ke patle garden ka Area 10 m² hai, par chaaron taraf fence (Perimeter) 1 + 10 + 1 + 10 = 22 m chahiye — L × W andar ka space deta hai, boundary nahi!",
    },
    diagnosticQuestion: {
      English: "If we want to put a ribbon all the way around a 5 cm × 3 cm notebook, are we finding boundary length (perimeter) or inside space (area)?",
      Hindi: "यदि 5 cm × 3 cm कॉपी के चारों ओर रिबन लगाना है, तो हम बाहरी सीमा (परिमाप) निकालेंगे या अंदर की जगह (क्षेत्रफल)?",
      Hinglish: "Agar 5 cm × 3 cm notebook ke chaaron taraf ribbon lagana hai, toh hum boundary (perimeter) nikalenge ya andar ka space (area)?",
    },
    independentRetryPrompt: {
      English: "Try a fresh rectangle of length 7 cm and width 3 cm: find its Perimeter AND its Area, stating the units for each.",
      Hindi: "अब 7 cm लंबाई और 3 cm चौड़ाई वाले आयत का परिमाप और क्षेत्रफल दोनों सही इकाई सहित निकालिए।",
      Hinglish: "Ab 7 cm length aur 3 cm width wale rectangle ka Perimeter aur Area dono correct units ke saath nikaliye.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: "math-area-perimeter",
    ncertSourceRef: "NCERT Class 6 Perimeter and Area; Class 7–8 Mensuration",
    incorrectReasoningPatterns: [
      /(?:\bperimeter\s*=\s*(?:l\s*[×*x]\s*w|length\s*[×*x]\s*width|length\s+times\s+width)\b|\b(?:multiply|multiplied)\s+length\s+and\s+width\s+for\s+perimeter\b|\barea\s*=\s*2\s*\(\s*l\s*\+\s*w\s*\)\b|(?:परिमाप).*(?:लंबाई).*(?:चौड़ाई).*गुणा|(?:परिमाप\s*के\s*लिए).*गुणा|(?:क्षेत्रफल).*(?:सभी\s*भुजाओं\s*को\s*जोड़|2\s*\(\s*l\s*\+\s*w\s*\))|\bperimeter\s+(?:ke\s+liye|ka\s+formula).*(?:length.*width.*(?:multiply|guna)|l\s*[×*x]\s*w)\b)/i,
    ],
  },
  {
    id: "math-integers-negative-times-negative",
    classRange: [7, 9],
    subjectSlug: "mathematics",
    chapterSlugs: ["integers", "rational-numbers"],
    topicKeywords: ["negative", "integers", "sign rule", "minus times minus", "पूर्णांक", "ऋणात्मक"],
    concept: "Sign Rule for Multiplying Two Negative Integers",
    prerequisiteConcept: "Class 6–7 Additive Inverse & Number-Line Direction Reversal",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Assuming that multiplying two negative numbers produces a negative result (confusing addition (−3) + (−2) = −5 with multiplication (−3) × (−2) = +6).",
    correctConceptualModel:
      "Multiplying by −1 reverses direction on the number line; reversing direction twice returns to the positive side, so (−a) × (−b) = +(a × b).",
    counterexample: {
      English:
        "Follow the pattern: (−3)×2 = −6, (−3)×1 = −3, (−3)×0 = 0. Each step adds +3, so the very next step (−3)×(−1) MUST be +3, and (−3)×(−2) = +6!",
      Hindi:
        "पैटर्न देखिए: (−3)×2 = −6, (−3)×1 = −3, (−3)×0 = 0। हर कदम पर +3 जुड़ रहा है, इसलिए अगला कदम (−3)×(−1) = +3 और (−3)×(−2) = +6 होना ही चाहिए!",
      Hinglish:
        "Pattern dekhiye: (−3)×2 = −6, (−3)×1 = −3, (−3)×0 = 0. Har step mein +3 add ho raha hai, toh agla step (−3)×(−1) = +3 aur (−3)×(−2) = +6 hoga!",
    },
    diagnosticQuestion: {
      English: "In the pattern (−2)×2 = −4, (−2)×1 = −2, (−2)×0 = 0, what changes at every step so you can predict (−2)×(−1)?",
      Hindi: "(−2)×2 = −4, (−2)×1 = −2, (−2)×0 = 0 पैटर्न में हर कदम पर कितना बदलाव हो रहा है?",
      Hinglish: "(−2)×2 = −4, (−2)×1 = −2, (−2)×0 = 0 pattern mein har step par kitna add ho raha hai?",
    },
    independentRetryPrompt: {
      English: "Try a fresh pair: evaluate (−4) × (−5) AND (−4) + (−5), explaining why their signs differ.",
      Hindi: "अब नया अभ्यास करें: (−4) × (−5) और (−4) + (−5) दोनों निकालिए और बताएँ कि दोनों के चिह्न अलग क्यों हैं।",
      Hinglish: "Ab fresh try kijiye: (−4) × (−5) aur (−4) + (−5) dono solve kijiye aur batayiye dono ke signs alag kyun hain.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: null,
    ncertSourceRef: "NCERT Class 7 Ch. 1 Integers",
    incorrectReasoningPatterns: [
      /(?:\bnegative\s+(?:times|multiplied by)\s+negative\s+(?:is|=)\s+negative\b|(?:ऋणात्मक|ऋण|माइनस).*(?:गुणा).*(?:ऋणात्मक|ऋण|माइनस).*(?:ऋणात्मक|ऋण|माइनस)|\b(?:minus|negative).*(?:multiply|guna|times).*(?:minus|negative).*(?:minus|negative)\s+hota\b)/i,
    ],
  },
  {
    id: "math-triangle-angle-sum-360",
    classRange: [6, 10],
    subjectSlug: "mathematics",
    chapterSlugs: ["triangles", "lines-and-angles", "understanding-quadrilaterals"],
    topicKeywords: ["triangle", "angle sum", "180", "360", "interior angles", "त्रिभुज", "कोण"],
    concept: "Angle-Sum Property of a Triangle (180°)",
    prerequisiteConcept: "Class 6 Straight Angle = 180°",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Assuming the interior angles of a triangle sum to 360° (confusing triangles with quadrilaterals or a full circle).",
    correctConceptualModel:
      "A triangle has 3 sides, so its interior angles always sum to (3 − 2) × 180° = 180° (one straight line); 360° is the sum for a 4-sided quadrilateral.",
    counterexample: {
      English:
        "Tear off the three corners of any paper triangle and place them side-by-side: they always form a straight line (180°), never a full circle (360°). Two triangles glued together make a quadrilateral (180° + 180° = 360°).",
      Hindi:
        "किसी कागज़ के त्रिभुज के तीनों कोने फाड़कर एक साथ रखें: वे हमेशा सीधी रेखा (180°) बनाते हैं, पूरा वृत्त (360°) नहीं। दो त्रिभुज मिलकर चतुर्भुज (360°) बनाते हैं।",
      Hinglish:
        "Kisi paper triangle ke teeno corners ko ek saath rakh kar dekhein: woh hamesha straight line (180°) banate hain, full circle (360°) nahi. Do triangles milkar quadrilateral (360°) banate hain.",
    },
    diagnosticQuestion: {
      English: "If a rectangle (360°) is cut diagonally into 2 identical triangles, what must the angle sum of 1 triangle be?",
      Hindi: "यदि एक आयत (360°) को विकर्ण से 2 बराबर त्रिभुजों में बाँटें, तो 1 त्रिभुज के कोणों का योग कितना होगा?",
      Hinglish: "Agar ek rectangle (360°) ko diagonal se 2 equal triangles mein kaatein, toh 1 triangle ka angle sum kitna hoga?",
    },
    independentRetryPrompt: {
      English: "Try a fresh triangle: two angles are 50° and 65°. Find the third angle and state the rule you used.",
      Hindi: "अब नए त्रिभुज में दो कोण 50° और 65° हैं — तीसरा कोण निकालिए और उपयोग किया गया नियम लिखिए।",
      Hinglish: "Ab naye triangle mein do angles 50° aur 65° hain — third angle nikaliye aur rule explain kijiye.",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "math-angles",
    ncertSourceRef: "NCERT Class 7 The Triangle and Its Properties; Class 9 Lines and Angles",
    incorrectReasoningPatterns: [
      /(?:\btriangle\s+(?:angles?\s+)?(?:add|sum)\s+(?:up\s+)?to\s+360\b|(?:त्रिभुज).*(?:कोणों|कोण).*360|\btriangle.*(?:angles?|kon).*360\b)/i,
    ],
  },
  {
    id: "math-algebra-transposition-sign-error",
    classRange: [7, 10],
    subjectSlug: "mathematics",
    chapterSlugs: ["linear-equations", "simple-equations", "algebraic-expressions"],
    topicKeywords: ["linear equation", "solve for x", "transpose", "2x", "equation", "समीकरण", "पक्षांतर"],
    concept: "Balancing Both Sides in Linear Equations",
    prerequisiteConcept: "Class 6–7 Inverse Operations (+ ↔ −, × ↔ ÷)",
    defaultRootCause: "procedural_error",
    commonMisconception:
      "Moving a term across the '=' sign without inverting its operation (e.g., 2x + 4 = 14 → 2x = 14 + 4), or dividing only one term before isolating 2x.",
    correctConceptualModel:
      "An equation is a balanced scale: whatever operation you apply to remove a term on the LHS must be applied equally to the RHS (subtract 4 from BOTH sides first, then divide BOTH sides by 2).",
    counterexample: {
      English:
        "Plug x = 9 back into 2x + 4 = 14: 2(9) + 4 = 22 ≠ 14! Adding 4 to the RHS tipped the balance. Subtracting 4 from BOTH sides gives 2x = 10 → x = 5, and 2(5) + 4 = 14 checks out!",
      Hindi:
        "x = 9 को 2x + 4 = 14 में रखकर जाँचिए: 2(9) + 4 = 22 ≠ 14! दोनों पक्षों से 4 घटाने पर 2x = 10 → x = 5 मिलता है, और 2(5) + 4 = 14 बिल्कुल सही बैठता है!",
      Hinglish:
        "x = 9 ko 2x + 4 = 14 mein put karke dekhiye: 2(9) + 4 = 22 ≠ 14! Dono sides se 4 subtract karne par 2x = 10 → x = 5 aata hai, aur 2(5) + 4 = 14 match karta hai!",
    },
    diagnosticQuestion: {
      English: "In 2x + 4 = 14, which operation removes '+ 4' from the left side while keeping both sides balanced?",
      Hindi: "2x + 4 = 14 में बाएँ पक्ष से '+ 4' हटाने के लिए दोनों पक्षों में क्या करना होगा?",
      Hinglish: "2x + 4 = 14 mein left side se '+ 4' hatane ke liye dono sides mein kaunsa operation lagana hoga?",
    },
    independentRetryPrompt: {
      English: "Now solve a fresh equation step by step: 3x − 5 = 16, and verify your value of x by substituting it back.",
      Hindi: "अब एक नया समीकरण हल करें: 3x − 5 = 16, और x का मान वापस रखकर जाँचें।",
      Hinglish: "Ab ek fresh equation solve kijiye: 3x − 5 = 16, aur x ki value wapas put karke verify kijiye.",
    },
    correctiveStrategy: "worked_example",
    recommendedSimulationId: "math-algebra",
    ncertSourceRef: "NCERT Class 7 Simple Equations; Class 8 Linear Equations in One Variable",
    incorrectReasoningPatterns: [
      /(?:\b(?:added\s+4\s+to\s+14|moved\s+\+?\s*4\s+without\s+changing\s+sign|forgot\s+to\s+change\s+sign\s+when\s+transposing|divided\s+14\s+by\s+2\s+first\s+before\s+subtracting|2x\s*=\s*18)\b|(?:पक्षांतर.*चिह्न\s*नहीं\s*बदला|14\s*में\s*4\s*जोड़\s*दिया|पहले\s*भाग\s*कर\s*दिया)|\b(?:transpose.*sign\s+change\s+nahi|14\s+mein\s+4\s+add\s+kar\s+diya)\b)/i,
    ],
  },
  {
    id: "math-algebra-freshman-dream-square",
    classRange: [8, 12],
    subjectSlug: "mathematics",
    chapterSlugs: ["algebraic-expressions", "polynomials", "quadratic-equations"],
    topicKeywords: ["(a+b)^2", "identity", "expand", "binomial", "polynomial", "सर्वसमिका"],
    concept: "Square of a Binomial Identity (a + b)² = a² + 2ab + b²",
    prerequisiteConcept: "Class 7–8 Distributive Property of Multiplication",
    defaultRootCause: "misapplied_formula",
    commonMisconception:
      "Distributing the exponent across addition as (a + b)² = a² + b², omitting the cross-term 2ab.",
    correctConceptualModel:
      "(a + b)² means (a + b)(a + b) = a(a + b) + b(a + b) = a² + ab + ba + b² = a² + 2ab + b².",
    counterexample: {
      English:
        "Test with a = 3, b = 4: (3 + 4)² = 7² = 49, whereas 3² + 4² = 9 + 16 = 25! The missing 24 is exactly the middle term 2ab = 2(3)(4) = 24.",
      Hindi:
        "a = 3, b = 4 रखकर जाँचिए: (3 + 4)² = 7² = 49, जबकि 3² + 4² = 9 + 16 = 25! गायब 24 वही मध्य पद 2ab = 2(3)(4) = 24 है।",
      Hinglish:
        "a = 3, b = 4 put karke dekhiye: (3 + 4)² = 7² = 49, jabki 3² + 4² = 9 + 16 = 25! Missing 24 wahi middle term 2ab = 2(3)(4) = 24 hai.",
    },
    diagnosticQuestion: {
      English: "When you multiply (x + 3)(x + 3) using every pair of terms, where do the two 3x terms come from?",
      Hindi: "(x + 3)(x + 3) का गुणा करने पर बीच के दोनों 3x पद कहाँ से आते हैं?",
      Hinglish: "(x + 3)(x + 3) ko multiply karte waqt beech ke dono 3x terms kahan se aate hain?",
    },
    independentRetryPrompt: {
      English: "Try a fresh expansion: expand (x + 5)² completely and check your answer by setting x = 2.",
      Hindi: "अब नया विस्तार करें: (x + 5)² को पूरा खोलिए और x = 2 रखकर सत्यापित कीजिए।",
      Hinglish: "Ab fresh expand kijiye: (x + 5)² ko poora expand kijiye aur x = 2 rakh kar verify kijiye.",
    },
    correctiveStrategy: "worked_example",
    recommendedSimulationId: "math-algebra",
    ncertSourceRef: "NCERT Class 8 Algebraic Expressions and Identities; Class 9 Polynomials",
    incorrectReasoningPatterns: [
      /(?:\(\s*[a-z]\s*\+\s*[a-z0-9]+\s*\)\s*(?:\^2|²)\s*=\s*[a-z]\s*(?:\^2|²)\s*\+\s*[a-z0-9]+\s*(?:\^2|²)?\b|\bsquare\s+each\s+term\s+separately\s+without\s+2ab\b|(?:दोनों\s*का\s*अलग\s*वर्ग\s*कर\s*के\s*जोड़|2ab\s*नहीं\s*आता)|\b(?:dono\s+ka\s+alag\s+square\s+karke\s+add)\b)/i,
    ],
  },
  {
    id: "math-slope-run-over-rise",
    classRange: [11, 12],
    subjectSlug: "mathematics",
    chapterSlugs: ["straight-lines", "coordinate-geometry", "linear-graphs"],
    topicKeywords: ["slope", "gradient", "straight line", "y = mx + c", "rise", "run", "ढाल"],
    concept: "Slope of a Line as Rise over Run (Δy / Δx)",
    prerequisiteConcept: "Class 9–10 Cartesian Coordinates (x, y)",
    defaultRootCause: "misapplied_formula",
    commonMisconception:
      "Computing slope upside-down as Δx / Δy (change in x divided by change in y) instead of Δy / Δx.",
    correctConceptualModel:
      "Slope m = (y₂ − y₁) / (x₂ − x₁) = rise / run measures vertical change per unit horizontal step.",
    counterexample: {
      English:
        "Consider a steep ramp rising 6 m over a 2 m horizontal base: slope = 6/2 = 3 (steep). Inverting it as 2/6 = 1/3 would claim a steep wall is nearly flat!",
      Hindi:
        "एक खड़ी ढलान सोचिए जो 2 m क्षैतिज दूरी में 6 m ऊपर चढ़ती है: ढाल = 6/2 = 3 (तीव्र)। इसे उलटकर 2/6 = 1/3 कहना गलत है।",
      Hinglish:
        "Ek steep ramp sochiye jo 2 m horizontal par 6 m upar chadhti hai: slope = 6/2 = 3 (steep). Ulta 2/6 = 1/3 karne par woh flat lagne lagegi!",
    },
    diagnosticQuestion: {
      English: "In m = (y₂ − y₁) / (x₂ − x₁), which coordinate difference goes in the numerator — vertical (y) or horizontal (x)?",
      Hindi: "m = (y₂ − y₁) / (x₂ − x₁) में अंश (numerator) में किसका अंतर आता है — y (ऊर्ध्वाधर) या x (क्षैतिज)?",
      Hinglish: "m = (y₂ − y₁) / (x₂ − x₁) mein numerator mein kiska difference aata hai — vertical (y) ya horizontal (x)?",
    },
    independentRetryPrompt: {
      English: "Find the slope of the line passing through (1, 3) and (4, 15), showing Δy and Δx separately.",
      Hindi: "बिंदु (1, 3) और (4, 15) से गुजरने वाली रेखा की ढाल निकालिए और Δy तथा Δx अलग-अलग दिखाइए।",
      Hinglish: "(1, 3) aur (4, 15) se pass hone wali line ka slope nikaliye aur Δy aur Δx alag-alag dikhaiye.",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "math-graphs",
    ncertSourceRef: "NCERT Class 11 Mathematics Ch. 9 Straight Lines",
    incorrectReasoningPatterns: [
      /(?:\b(?:slope|m)\s*=\s*(?:dx\s*\/\s*dy|Δx\s*\/\s*Δy|\(\s*x2\s*-\s*x1\s*\)\s*\/\s*\(\s*y2\s*-\s*y1\s*\)|run\s*\/\s*rise|run\s+over\s+rise)\b|(?:ढाल\s*=\s*x.*\/.*y|x\s*का\s*अंतर\s*बटे\s*y)|\b(?:slope\s*=\s*x.*\/.*y|run\s+over\s+rise)\b)/i,
    ],
  },

  // ===========================================================================
  // PHYSICS & SCIENCE (CLASSES 6–12)
  // ===========================================================================
  {
    id: "physics-ohms-law-multiply-v-r",
    classRange: [10, 12],
    subjectSlug: "science",
    chapterSlugs: ["electricity", "current-electricity"],
    topicKeywords: ["ohm", "current", "voltage", "resistance", "i = v/r", "v = ir", "ओम", "धारा", "प्रतिरोध"],
    concept: "Ohm's Law Rearrangement (V = I × R ⇒ I = V / R)",
    prerequisiteConcept: "Class 8 Algebraic Formula Rearrangement",
    defaultRootCause: "misapplied_formula",
    commonMisconception:
      "Multiplying Voltage and Resistance (I = V × R) to find Current instead of dividing I = V / R.",
    correctConceptualModel:
      "Since V = I × R, solving for current divides both sides by R: I = V / R. Higher resistance opposes current, so current decreases when R increases.",
    counterexample: {
      English:
        "If I were V × R, doubling resistance would DOUBLE the current — meaning a huge roadblock makes traffic flow faster! In reality, more resistance lowers current: I = V / R.",
      Hindi:
        "यदि I = V × R होता, तो प्रतिरोध दोगुना करने पर धारा दोगुनी हो जाती — मानो सड़क पर बड़ी रुकावट से ट्रैफिक और तेज़ चले! असल में प्रतिरोध बढ़ने पर धारा घटती है: I = V / R।",
      Hinglish:
        "Agar I = V × R hota, toh resistance double karne par current double ho jata — jaise roadblock badhne se traffic tez ho jaye! Actually zyada resistance current ko kam karta hai: I = V / R.",
    },
    diagnosticQuestion: {
      English: "If voltage stays at 12 V and resistance increases from 4 Ω to 6 Ω, should current become larger or smaller?",
      Hindi: "यदि वोल्टेज 12 V स्थिर रहे और प्रतिरोध 4 Ω से बढ़कर 6 Ω हो जाए, तो धारा बढ़ेगी या घटेगी?",
      Hinglish: "Agar voltage 12 V fixed rahe aur resistance 4 Ω se badhkar 6 Ω ho jaye, toh current badhega ya kam hoga?",
    },
    independentRetryPrompt: {
      English: "Try a fresh circuit: find current I when V = 18 V and R = 6 Ω, showing the exact equation and unit.",
      Hindi: "अब नया परिपथ हल करें: जब V = 18 V और R = 6 Ω हो, तो धारा I सूत्र और इकाई सहित निकालिए।",
      Hinglish: "Ab ek fresh circuit solve kijiye: jab V = 18 V aur R = 6 Ω ho, toh current I formula aur unit ke saath nikaliye.",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "physics-electricity",
    ncertSourceRef: "NCERT Class 10 Science Ch. 11 Electricity; Class 12 Physics Ch. 3 Current Electricity",
    incorrectReasoningPatterns: [
      /(?:\b(?:multiplied|multiply)\s+(?:voltage|v)\s+(?:and|by|with)\s+(?:resistance|r)\s+(?:to\s+find|for)\s+(?:current|i)\b|\bi\s*=\s*v\s*[×*x]\s*r\b|(?:धारा|करंट)\s*(?:निकालने\s*के\s*लिए|के\s*लिए).*(?:वोल्टेज|विभवांतर).*(?:प्रतिरोध).*गुणा|\b(?:current|i)\s+(?:ke\s+liye|nikalne\s+ke\s+liye).*(?:voltage|v).*(?:resistance|r).*(?:multiply|guna)\b)/i,
    ],
  },
  {
    id: "physics-electricity-current-consumed",
    classRange: [7, 12],
    subjectSlug: "science",
    chapterSlugs: ["electricity", "electric-current", "current-electricity"],
    topicKeywords: ["series circuit", "current consumed", "bulb", "charge conservation", "धारा खर्च"],
    concept: "Conservation of Current in a Series Circuit",
    prerequisiteConcept: "Class 7 Closed Electric Circuit & Flow of Charge",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Believing electric current gets used up or reduced after passing through a bulb or resistor in series.",
    correctConceptualModel:
      "Electrical ENERGY is converted into light/heat in a bulb, while electric CHARGE (and therefore current I) is conserved — the exact same current flows everywhere in a single series loop.",
    counterexample: {
      English:
        "Think of water in a closed pipe loop turning a waterwheel: the water loses pressure energy to spin the wheel, yet the same litres/second of water exits the wheel as entered — none of the water disappears!",
      Hindi:
        "बंद पाइप में बहते पानी से घूमती चक्की सोचिए: पानी अपनी ऊर्जा चक्की घुमाने में देता है, पर जितना पानी अंदर जाता है उतना ही बाहर निकलता है — वैसे ही श्रेणी परिपथ में धारा समान रहती है, केवल ऊर्जा रूपांतरित होती है!",
      Hinglish:
        "Closed pipe mein paani se ghoomti chakki sochiye: paani apni energy chakki ko deta hai, par jitna paani andar gaya utna hi bahar nikalta hai — series circuit mein current same rehta hai, energy convert hoti hai!",
    },
    diagnosticQuestion: {
      English: "In a series circuit with one battery and two bulbs, if an ammeter reads 0.5 A before Bulb 1, what will an identical ammeter read after Bulb 2?",
      Hindi: "एक बैटरी और दो बल्बों के श्रेणी परिपथ में यदि पहले बल्ब से पहले ऐमीटर 0.5 A दिखाता है, तो दूसरे बल्ब के बाद कितना दिखाएगा?",
      Hinglish: "Ek battery aur do bulbs ke series circuit mein agar Bulb 1 se pehle ammeter 0.5 A dikhaye, toh Bulb 2 ke baad kitna dikhayega?",
    },
    independentRetryPrompt: {
      English: "In your own words, distinguish what stays constant (current) from what is transformed (electrical energy) across a series resistor.",
      Hindi: "अपने शब्दों में बताएँ कि श्रेणी प्रतिरोधक में क्या समान रहता है (धारा) और क्या रूपांतरित होता है (विद्युत ऊर्जा)?",
      Hinglish: "Apne words mein batayiye ki series resistor mein kya constant rehta hai (current) aur kya convert hota hai (electrical energy)?",
    },
    correctiveStrategy: "visual_analogy",
    recommendedSimulationId: "physics-electricity",
    ncertSourceRef: "NCERT Class 10 Science Ch. 11 Electricity (Resistors in Series)",
    incorrectReasoningPatterns: [
      /(?:\bcurrent\s+(?:is\s+|gets\s+)?(?:used up|consumed|finishes|runs out)\b|(?:विद्युत\s*धारा|धारा|करंट).*(?:खर्च|खत्म|समाप्त)\s*हो\s*जात|\bcurrent\s+.*(?:khatam|kharch|consume|use up)\s+ho\s+jat\w*\b)/i,
    ],
  },
  {
    id: "physics-gravity-heavier-falls-faster",
    classRange: [8, 12],
    subjectSlug: "science",
    chapterSlugs: ["gravitation", "force-and-laws-of-motion", "motion"],
    topicKeywords: ["gravity", "free fall", "heavier", "acceleration due to gravity", "guru", "गुरुत्वाकर्षण"],
    concept: "Mass-Independence of Gravitational Acceleration in Vacuum",
    prerequisiteConcept: "Class 9 Newton's Second Law (a = F / m)",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Thinking heavier objects inherently fall faster under gravity alone (confusing air resistance on a feather with gravitational acceleration g).",
    correctConceptualModel:
      "Gravitational force F = GMm/R² is larger on a heavier mass, but inertia m is proportionally larger too, so m cancels out: g = F/m = GM/R² is identical for all objects in vacuum.",
    counterexample: {
      English:
        "Drop a flat sheet of paper next to a coin (air slows the flat paper), then crumple the EXACT same paper tightly (same mass!) and drop it again — now both hit together because air drag dropped, not because mass changed!",
      Hindi:
        "एक खुले कागज़ और सिक्के को गिराएँ (हवा कागज़ को रोकती है), फिर उसी कागज़ को मोड़कर गोला बनाएँ (द्रव्यमान वही है!) और गिराएँ — अब दोनों साथ गिरते हैं क्योंकि हवा का प्रतिरोध कम हो गया, द्रव्यमान नहीं बदला!",
      Hinglish:
        "Ek flat paper aur coin ko giraiye (air paper ko slow karti hai), phir usi paper ko tightly crumple karke (same mass!) giraiye — ab dono saath girte hain kyunki air drag kam hua, mass nahi badla!",
    },
    diagnosticQuestion: {
      English: "In a vacuum tube with zero air resistance, if a 1 kg iron ball and a 10 kg iron ball are dropped from the same height, which hits the bottom first?",
      Hindi: "निर्वात (शून्य वायु प्रतिरोध) में एक ही ऊँचाई से 1 kg और 10 kg के लोहे के गोले गिराए जाएँ, तो पहले कौन नीचे पहुँचेगा?",
      Hinglish: "Vacuum (zero air resistance) mein same height se 1 kg aur 10 kg ke iron balls giraye jayein, toh pehle kaun neeche pahunchega?",
    },
    independentRetryPrompt: {
      English: "Using F = mg and a = F/m, show in two short lines why the mass m cancels out during free fall.",
      Hindi: "F = mg और a = F/m का उपयोग करके दो छोटे चरणों में दिखाएँ कि मुक्त पतन में द्रव्यमान m कैसे कट जाता है।",
      Hinglish: "F = mg aur a = F/m use karke do short lines mein dikhaiye ki free fall mein mass m kaise cancel ho jata hai.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: "physics-force",
    ncertSourceRef: "NCERT Class 9 Science Ch. 9 Gravitation; Class 11 Physics Ch. 7 Gravitation",
    incorrectReasoningPatterns: [
      /(?:\bheavier\s+(?:objects?\s+)?fall(?:s)?\s+faster\b|(?:भारी\s*(?:वस्तु|चीज़|पिंड)).*(?:तेज़|जल्दी|पहले)\s*गिर|\b(?:bhari\s+(?:cheez|object|vastu)).*(?:tez|jaldi|pehle)\s+gir\w*\b)/i,
    ],
  },
  {
    id: "physics-force-needed-for-constant-velocity",
    classRange: [9, 12],
    subjectSlug: "science",
    chapterSlugs: ["force-and-laws-of-motion", "laws-of-motion", "motion"],
    topicKeywords: ["inertia", "constant velocity", "newton", "first law", "net force", "जड़त्व", "बल"],
    concept: "Newton's First Law: Zero Net Force for Constant Velocity",
    prerequisiteConcept: "Class 8–9 Balanced vs. Unbalanced Forces & Friction",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Assuming a continuous forward net force is required to keep an object moving at constant velocity.",
    correctConceptualModel:
      "Net force causes ACCELERATION (change in velocity), not constant motion. On Earth we keep pushing only to cancel friction; with zero net force, a moving object keeps moving at constant velocity (Newton's 1st Law).",
    counterexample: {
      English:
        "A hockey puck glides almost effortlessly across smooth ice long after your stick stops touching it — if motion needed a continuous push, it would freeze instantly the moment it left the stick!",
      Hindi:
        "बर्फ पर हॉकी पक स्टिक छोड़ने के बाद भी दूर तक फिसलता रहता है — यदि गति के लिए लगातार बल ज़रूरी होता, तो स्टिक हटते ही वह तुरंत रुक जाता!",
      Hinglish:
        "Smooth ice par hockey puck stick chhodne ke baad bhi aage slide karta rehta hai — agar motion ke liye lagataar force chahiye hota, toh stick hat-te hi ruk jata!",
    },
    diagnosticQuestion: {
      English: "If a car cruises straight at a steady 60 km/h and engine thrust exactly balances friction + air drag, what is the NET force on the car?",
      Hindi: "यदि कार सीधी सड़क पर स्थिर 60 km/h से चल रही है और इंजन बल घर्षण के ठीक बराबर है, तो कार पर कुल (नेट) बल कितना है?",
      Hinglish: "Agar car straight road par steady 60 km/h se chal rahi hai aur engine force friction ko exactly balance kar rahi hai, toh NET force kitna hai?",
    },
    independentRetryPrompt: {
      English: "A spacecraft drifts in deep space (zero friction) with engines OFF. Describe its velocity after 10 minutes and state which Newton's law explains it.",
      Hindi: "अंतरिक्ष (शून्य घर्षण) में इंजन बंद होने पर एक यान के वेग का 10 मिनट बाद क्या होगा और यह न्यूटन के किस नियम से स्पष्ट होता है?",
      Hinglish: "Deep space (zero friction) mein engine OFF hone par spacecraft ki velocity 10 minutes baad kaisi hogi, aur kaunsa Newton's law lagta hai?",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "physics-motion",
    ncertSourceRef: "NCERT Class 9 Science Ch. 8 Force and Laws of Motion; Class 11 Physics Ch. 4 Laws of Motion",
    incorrectReasoningPatterns: [
      /(?:\b(?:force\s+is\s+(?:always\s+)?(?:needed|required)\s+to\s+keep\s+(?:moving|motion)|constant\s+(?:speed|velocity)\s+(?:needs|requires)\s+(?:a\s+)?(?:net\s+)?force|no\s+force\s+means\s+it\s+(?:must\s+)?stops?)\b|(?:लगातार\s*बल\s*के\s*बिना.*रुक\s*जा|स्थिर\s*वेग\s*के\s*लिए\s*बल\s*चाहिए)|\b(?:constant\s+(?:speed|velocity)\s+ke\s+liye\s+force\s+chahiye|bina\s+force\s+ke\s+ruk\s+jayega)\b)/i,
    ],
  },
  {
    id: "physics-light-reflection-angle-from-surface",
    classRange: [7, 10],
    subjectSlug: "science",
    chapterSlugs: ["light", "light-reflection-and-refraction"],
    topicKeywords: ["angle of incidence", "normal", "reflection", "mirror", "परावर्तन", "अभिलंब", "आपतन कोण"],
    concept: "Angles of Incidence and Reflection Measured from the Normal",
    prerequisiteConcept: "Class 6–7 Perpendicular (90°) Line",
    defaultRootCause: "reading_interpretation_error",
    commonMisconception:
      "Measuring the angle of incidence between the ray and the mirror surface instead of between the ray and the perpendicular normal.",
    correctConceptualModel:
      "Both angle of incidence (i) and angle of reflection (r) are measured from the NORMAL (90° to the mirror). If a ray makes 30° with the mirror surface, then i = 90° − 30° = 60°.",
    counterexample: {
      English:
        "If a laser beam hits a flat mirror straight on (perpendicular, along the normal), it bounces straight back along itself — so angle of incidence is 0°, NOT 90°!",
      Hindi:
        "यदि प्रकाश किरण समतल दर्पण पर ठीक सीधी (अभिलंब के साथ) पड़े, तो वह उसी रास्ते लौट जाती है — इसलिए आपतन कोण 0° है, 90° नहीं!",
      Hinglish:
        "Agar light ray mirror par seedhi perpendicular (normal ke along) pade, toh wahi wapas laut jati hai — isliye angle of incidence 0° hai, 90° nahi!",
    },
    diagnosticQuestion: {
      English: "The normal makes 90° with the mirror surface. If a ray makes 25° with the mirror surface, what angle does it make with the normal?",
      Hindi: "अभिलंब दर्पण की सतह से 90° बनाता है। यदि किरण सतह से 25° बनाती है, तो अभिलंब से कितना कोण बनाएगी?",
      Hinglish: "Normal mirror surface se 90° banata hai. Agar ray surface se 25° banati hai, toh normal se kitna angle banayegi?",
    },
    independentRetryPrompt: {
      English: "Try a fresh ray: a light ray strikes a plane mirror at 40° to the mirror surface. Find both angle of incidence i and angle of reflection r.",
      Hindi: "अब नया प्रश्न: एक किरण समतल दर्पण की सतह से 40° पर टकराती है। आपतन कोण i और परावर्तन कोण r निकालिए।",
      Hinglish: "Ab fresh try kijiye: ek light ray plane mirror surface se 40° par padti hai. Angle of incidence i aur reflection r dono nikaliye.",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "physics-light",
    ncertSourceRef: "NCERT Class 8 Light; Class 10 Science Ch. 9 Light — Reflection and Refraction",
    incorrectReasoningPatterns: [
      /(?:\b(?:angle\s+of\s+incidence\s+is\s+(?:measured\s+)?(?:from|with)\s+the\s+(?:mirror|surface)|ray\s+makes\s+\d+°?\s+with\s+mirror\s+so\s+i\s*=)\b|(?:दर्पण\s*की\s*सतह\s*से\s*आपतन\s*कोण|अभिलंब\s*से\s*नहीं\s*सतह\s*से)|\b(?:mirror\s+surface\s+se\s+angle\s+of\s+incidence|normal\s+se\s+nahi\s+surface\s+se)\b)/i,
    ],
  },
  {
    id: "physics-electrostatics-like-charges-or-inverse-square",
    classRange: [12, 12],
    subjectSlug: "physics",
    chapterSlugs: ["electric-charges-and-fields", "electrostatic-potential"],
    topicKeywords: ["coulomb", "electrostatic", "charge", "1/r^2", "inverse square", "कूलॉम", "आवेश"],
    concept: "Coulomb's Law Inverse-Square Dependence (F ∝ 1/r²)",
    prerequisiteConcept: "Class 10–11 Ratio & Inverse-Square Scaling",
    defaultRootCause: "misapplied_formula",
    commonMisconception:
      "Assuming doubling the distance between two point charges merely halves the electrostatic force (1/r) instead of reducing it to one-fourth (1/r²).",
    correctConceptualModel:
      "By Coulomb's Law, F = k|q₁q₂| / r². Because distance r is SQUARED in the denominator, doubling r multiplies r² by 4, reducing force to F/4.",
    counterexample: {
      English:
        "Substitute r = 1 m → 1/1² = 1; now double to r = 2 m → 1/2² = 1/4, NOT 1/2! Dropping the square underestimates how rapidly electric force weakens with distance.",
      Hindi:
        "r = 1 m पर 1/1² = 1 मिलता है; दूरी दोगुनी r = 2 m करने पर 1/2² = 1/4 मिलता है, 1/2 नहीं! वर्ग (r²) छोड़ने पर बल का मान गलत आता है।",
      Hinglish:
        "r = 1 m par 1/1² = 1 hota hai; distance double karke r = 2 m karne par 1/2² = 1/4 milta hai, 1/2 nahi! Square (r²) chhodne se force galat aati hai.",
    },
    diagnosticQuestion: {
      English: "In Coulomb's law F = k|q₁q₂|/r², if r is replaced by 2r, what does (2r)² simplify to?",
      Hindi: "कूलॉम के नियम F = k|q₁q₂|/r² में r को 2r करने पर (2r)² का मान क्या होता है?",
      Hinglish: "Coulomb's law F = k|q₁q₂|/r² mein r ko 2r karne par (2r)² kya ban jata hai?",
    },
    independentRetryPrompt: {
      English: "Two charges exert 36 N at distance r. What force do they exert if separation is tripled to 3r? Show the exact ratio.",
      Hindi: "r दूरी पर दो आवेशों के बीच बल 36 N है। दूरी तिगुनी (3r) करने पर नया बल कितना होगा? सटीक अनुपात दिखाएँ।",
      Hinglish: "r distance par do charges ke beech force 36 N hai. Distance triple (3r) karne par naya force kitna hoga? Ratio dikhaiye.",
    },
    correctiveStrategy: "worked_example",
    recommendedSimulationId: "physics-electrostatics",
    ncertSourceRef: "NCERT Class 12 Physics Ch. 1 Electric Charges and Fields",
    incorrectReasoningPatterns: [
      /(?:\b(?:doubling\s+(?:the\s+)?distance\s+(?:halves|makes\s+force\s+half)|f\s*=\s*k\s*q1\s*q2\s*\/\s*r\b(?!\s*(?:\^2|²))|like\s+charges\s+attract)\b|(?:दूरी\s*दोगुनी\s*करने\s*पर\s*बल\s*आधा|समान\s*आवेश\s*आकर्षित)|\b(?:distance\s+double\s+karne\s+par\s+force\s+half|like\s+charges\s+attract)\b)/i,
    ],
  },

  // ===========================================================================
  // CHEMISTRY (CLASSES 9–12)
  // ===========================================================================
  {
    id: "chemistry-helium-eight-valence",
    classRange: [9, 11],
    subjectSlug: "science",
    chapterSlugs: ["structure-of-the-atom", "periodic-classification", "classification-of-elements"],
    topicKeywords: ["helium", "group 18", "noble gas", "valence", "duplet", "हीलियम", "संयोजक इलेक्ट्रॉन"],
    concept: "Helium as the Group 18 Duplet Exception (2 Valence Electrons)",
    prerequisiteConcept: "Class 9 K-Shell Maximum Capacity = 2n² = 2",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Assuming Helium has 8 valence electrons simply because it sits in Group 18 with Neon and Argon.",
    correctConceptualModel:
      "Elements in the same group generally share similar chemical properties, but Helium (Z = 2) has only 2 electrons filling its K-shell (duplet), while Neon (2, 8) and Argon (2, 8, 8) have 8 valence electrons (octet).",
    counterexample: {
      English:
        "Helium's atomic number is Z = 2 — it only HAS 2 electrons in total! It is physically impossible for an atom with 2 total electrons to have 8 valence electrons.",
      Hindi:
        "हीलियम का परमाणु क्रमांक Z = 2 है — इसमें कुल 2 ही इलेक्ट्रॉन होते हैं! जिस परमाणु में कुल 2 इलेक्ट्रॉन हैं, उसमें 8 संयोजक इलेक्ट्रॉन होना असंभव है।",
      Hinglish:
        "Helium ka atomic number Z = 2 hai — isme total sirf 2 hi electrons hote hain! 2 total electrons wale atom mein 8 valence electrons hona impossible hai.",
    },
    diagnosticQuestion: {
      English: "Since Helium has atomic number 2 and its K-shell holds at most 2 electrons, why is Helium still chemically stable like Neon?",
      Hindi: "जब हीलियम में केवल 2 इलेक्ट्रॉन हैं, तो वह भी निऑन की तरह रासायनिक रूप से स्थायी क्यों है?",
      Hinglish: "Jab Helium mein sirf 2 electrons hain, toh woh Neon ki tarah chemically stable kyun hai?",
    },
    independentRetryPrompt: {
      English: "Compare the valence electrons of Helium (Z=2), Neon (Z=10), and Argon (Z=18), naming which follows a duplet vs. an octet.",
      Hindi: "हीलियम (Z=2), निऑन (Z=10) और आर्गन (Z=18) के संयोजक इलेक्ट्रॉनों की तुलना करें और बताएँ किसमें द्विक (duplet) और किसमें अष्टक (octet) है।",
      Hinglish: "Helium (Z=2), Neon (Z=10) aur Argon (Z=18) ke valence electrons compare kijiye aur batayiye kisme duplet aur kisme octet hai.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: "chemistry-periodic",
    ncertSourceRef: "NCERT Class 9 Structure of the Atom; Class 11 Classification of Elements",
    incorrectReasoningPatterns: [
      /(?:\bhelium\s+has\s+8\s+valence\b|\bgroup\s+18\s+all\s+have\s+8\s+valence\b|(?:हीलियम).*(?:8\s*संयोजक|आठ\s*संयोजक)|\bhelium.*8\s+valence\b)/i,
    ],
  },
  {
    id: "chemistry-m-shell-general-capacity-8",
    classRange: [9, 11],
    subjectSlug: "science",
    chapterSlugs: ["structure-of-the-atom", "structure-of-atom"],
    topicKeywords: ["m shell", "2n^2", "2n²", "shell capacity", "electron configuration", "कोश", "इलेक्ट्रॉन विन्यास"],
    concept: "General 2n² Shell Capacity vs. Outermost-Shell Octet Rule",
    prerequisiteConcept: "Class 9 Bohr–Bury Shell Rules (2n² and Outermost Limit 8)",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Claiming the M shell (n = 3) can hold at most 8 electrons in general, instead of 2(3)² = 18.",
    correctConceptualModel:
      "By 2n², the M shell (n = 3) has a GENERAL capacity of 2(3)² = 18 electrons. For the first 18 elements (up to Argon: 2, 8, 8), M only fills to 8 because the outermost shell cannot hold more than 8 before N starts filling.",
    counterexample: {
      English:
        "Check 2n² for n = 3: 2 × 3² = 2 × 9 = 18! In Iron (Z = 26, configuration 2, 8, 14, 2), the M shell holds 14 electrons — proving its capacity is 18, not 8.",
      Hindi:
        "n = 3 के लिए 2n² जाँचिए: 2 × 3² = 18! आयरन (Z = 26, विन्यास 2, 8, 14, 2) में M कोश में 14 इलेक्ट्रॉन होते हैं — यानी इसकी सामान्य क्षमता 18 है, 8 नहीं।",
      Hinglish:
        "n = 3 ke liye 2n² check kijiye: 2 × 3² = 18! Iron (Z = 26, config 2, 8, 14, 2) mein M shell mein 14 electrons hote hain — yani general capacity 18 hai, 8 nahi.",
    },
    diagnosticQuestion: {
      English: "Why does Calcium (Z = 20) have configuration 2, 8, 8, 2 instead of 2, 8, 10 even though the M shell can hold up to 18?",
      Hindi: "यद्यपि M कोश में 18 इलेक्ट्रॉन आ सकते हैं, फिर भी कैल्शियम (Z = 20) का विन्यास 2, 8, 10 के बजाय 2, 8, 8, 2 क्यों होता है?",
      Hinglish: "Jabki M shell 18 electrons hold kar sakta hai, phir bhi Calcium (Z = 20) ka config 2, 8, 10 ke bajay 2, 8, 8, 2 kyun hota hai?",
    },
    independentRetryPrompt: {
      English: "Calculate the general 2n² capacities of K (n=1), L (n=2), and M (n=3) shells, AND explain why Argon (Z=18) is written 2, 8, 8.",
      Hindi: "K (n=1), L (n=2) और M (n=3) कोशों की 2n² क्षमता निकालिए और बताइए कि आर्गन (Z=18) को 2, 8, 8 क्यों लिखते हैं।",
      Hinglish: "K (n=1), L (n=2) aur M (n=3) shells ki 2n² capacities nikaliye aur explain kijiye Argon (Z=18) ko 2, 8, 8 kyun likhte hain.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: "chemistry-atomic",
    ncertSourceRef: "NCERT Class 9 Science Ch. 4 Structure of the Atom (Bohr–Bury Scheme)",
    incorrectReasoningPatterns: [
      /(?:\bm\s*shell\s+(?:can\s+only\s+hold|max(?:imum)?\s+capacity\s+is|holds?\s+at\s+most)\s+8\b|(?:m\s*कोश\s*की\s*अधिकतम\s*क्षमता\s*8)|\b(?:m\s+shell\s+ki\s+max\s+capacity\s+8)\b)/i,
    ],
  },
  {
    id: "chemistry-balancing-change-subscripts",
    classRange: [10, 11],
    subjectSlug: "science",
    chapterSlugs: ["chemical-reactions-and-equations", "some-basic-concepts-of-chemistry"],
    topicKeywords: ["balance", "chemical equation", "subscript", "coefficient", "संतुलित समीकरण"],
    concept: "Balancing Equations Using Coefficients Only (Never Subscripts)",
    prerequisiteConcept: "Class 9 Chemical Formulae & Law of Conservation of Mass",
    defaultRootCause: "procedural_error",
    commonMisconception:
      "Changing chemical subscripts (e.g., turning H₂O into H₂O₂) instead of placing coefficients in front of formulae to balance atoms.",
    correctConceptualModel:
      "Subscripts define WHAT substance a molecule is; changing H₂O to H₂O₂ turns drinking water into toxic hydrogen peroxide! Only adjust front coefficients (2H₂ + O₂ → 2H₂O).",
    counterexample: {
      English:
        "Changing H₂O to H₂O₂ balances oxygen count, but H₂O is drinking water while H₂O₂ is antiseptic bleach (hydrogen peroxide) — a completely different chemical!",
      Hindi:
        "H₂O को H₂O₂ बनाने से ऑक्सीजन बराबर तो दिखता है, पर H₂O पीने का पानी है और H₂O₂ हाइड्रोजन पेरॉक्साइड — बिल्कुल अलग रसायन!",
      Hinglish:
        "H₂O ko H₂O₂ karne se oxygen equal lagta hai, par H₂O peene ka paani hai aur H₂O₂ hydrogen peroxide (bleach) — bilkul alag substance!",
    },
    diagnosticQuestion: {
      English: "To balance H₂ + O₂ → H₂O without altering water's formula, what coefficient goes in front of H₂O and H₂?",
      Hindi: "H₂O का सूत्र बदले बिना H₂ + O₂ → H₂O को संतुलित करने के लिए H₂O और H₂ के आगे कौन-सा गुणांक (coefficient) लगेगा?",
      Hinglish: "H₂O ka formula badle bina H₂ + O₂ → H₂O balance karne ke liye H₂O aur H₂ ke aage kaunsa coefficient lagayenge?",
    },
    independentRetryPrompt: {
      English: "Balance a fresh equation using coefficients only: Mg + O₂ → MgO, and verify atom counts on both sides.",
      Hindi: "केवल गुणांकों (coefficients) का उपयोग करके Mg + O₂ → MgO को संतुलित करें और दोनों ओर परमाणु गिनें।",
      Hinglish: "Sirf coefficients use karke Mg + O₂ → MgO balance kijiye aur dono sides ke atoms count karke verify kijiye.",
    },
    correctiveStrategy: "worked_example",
    recommendedSimulationId: "chemistry-reactions",
    ncertSourceRef: "NCERT Class 10 Science Ch. 1 Chemical Reactions and Equations",
    incorrectReasoningPatterns: [
      /(?:\b(?:change(?:d)?\s+(?:the\s+)?subscript|h2o2\s+to\s+balance|made\s+h2o\s+into\s+h2o2|mgo2\s+to\s+balance)\b|(?:सबस्क्रिप्ट\s*बदल|H2O\s*को\s*H2O2\s*कर)|\b(?:subscript\s+change\s+kiya|h2o\s+ko\s+h2o2\s+banaya)\b)/i,
    ],
  },

  // ===========================================================================
  // BIOLOGY (CLASSES 6–12)
  // ===========================================================================
  {
    id: "biology-plants-only-photosynthesize",
    classRange: [7, 11],
    subjectSlug: "science",
    chapterSlugs: ["life-processes", "respiration-in-organisms", "photosynthesis"],
    topicKeywords: ["photosynthesis", "plant respiration", "oxygen", "day and night", "प्रकाश संश्लेषण", "श्वसन"],
    concept: "Continuous Cellular Respiration in Plants Alongside Photosynthesis",
    prerequisiteConcept: "Class 7 Living Cells Need Energy (Respiration) Continuously",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Thinking plants only perform photosynthesis (never respiration), or that plants breathe only at night.",
    correctConceptualModel:
      "Plants respire 24/7 (day AND night) to release ATP energy from glucose for living cells. In daylight, photosynthesis runs faster than respiration, producing net oxygen; at night only respiration continues.",
    counterexample: {
      English:
        "Plant roots grow underground in total darkness with zero chlorophyll — without continuous respiration breaking down food for energy, the roots would die within hours!",
      Hindi:
        "पौधों की जड़ें ज़मीन के अंदर घने अंधेरे में रहती हैं जहाँ प्रकाश संश्लेषण नहीं होता — यदि जड़ों में दिन-रात श्वसन न चले, तो वे ऊर्जा के बिना मर जाएँगी!",
      Hinglish:
        "Plant roots zameen ke andar andhere mein hoti hain jahan photosynthesis nahi hoti — bina 24/7 respiration ke unhe energy hi nahi milegi!",
    },
    diagnosticQuestion: {
      English: "During bright sunlight, are plant cells doing ONLY photosynthesis, or BOTH photosynthesis and respiration?",
      Hindi: "तेज़ धूप के समय पौधे की कोशिकाएँ केवल प्रकाश संश्लेषण करती हैं, या प्रकाश संश्लेषण और श्वसन दोनों?",
      Hinglish: "Bright sunlight mein plant cells sirf photosynthesis karti hain ya photosynthesis aur respiration dono?",
    },
    independentRetryPrompt: {
      English: "Explain in two short sentences why a green leaf releases net O₂ in sunlight but net CO₂ in darkness.",
      Hindi: "दो छोटे वाक्यों में बताएँ कि हरी पत्ती धूप में शुद्ध O₂ और अंधेरे में शुद्ध CO₂ क्यों छोड़ती है।",
      Hinglish: "Do short sentences mein batayiye ki green leaf sunlight mein net O₂ aur darkness mein net CO₂ kyun release karti hai.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: "biology-photosynthesis",
    ncertSourceRef: "NCERT Class 7 Respiration in Organisms; Class 10 Life Processes",
    incorrectReasoningPatterns: [
      /(?:\b(?:plants\s+(?:do\s+not|don'?t|never)\s+respire|plants\s+only\s+(?:do\s+)?photosynthesis|plants\s+respire\s+only\s+at\s+night)\b|(?:पौधे\s*श्वसन\s*नहीं\s*करते|पौधे\s*केवल\s*रात\s*में\s*श्वसन)|\b(?:plants\s+respire\s+nahi\s+karte|sirf\s+raat\s+mein\s+respiration)\b)/i,
    ],
  },
  {
    id: "biology-food-chain-100-percent-energy",
    classRange: [8, 12],
    subjectSlug: "science",
    chapterSlugs: ["our-environment", "ecosystem"],
    topicKeywords: ["food chain", "trophic level", "10% law", "10 percent", "energy transfer", "खाद्य श्रृंखला"],
    concept: "Unidirectional Flow & the 10% Energy Transfer Law",
    prerequisiteConcept: "Class 7–8 Cellular Respiration Releases Heat Energy",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Assuming all (100%) energy passes intact from producers to top predators, or that energy recycles back from decomposers to plants.",
    correctConceptualModel:
      "Only ~10% of energy moves from one trophic level to the next; ~90% is used in life processes and lost as heat. Energy flow is unidirectional (never recycled back to the Sun).",
    counterexample: {
      English:
        "If 100% of energy transferred up every step, ecosystems could easily have 50 predator levels — yet real food chains rarely exceed 3–4 levels because 1000 J → 100 J → 10 J → 1 J runs out fast!",
      Hindi:
        "यदि हर स्तर पर 100% ऊर्जा आगे जाती, तो खाद्य श्रृंखलाएँ 50 स्तर लंबी होतीं — पर असल में 1000 J → 100 J → 10 J → 1 J होते-होते 3–4 स्तरों में ही ऊर्जा बहुत कम बचती है!",
      Hinglish:
        "Agar har level par 100% energy pass hoti, toh food chains 50 levels lambi hoti — par 1000 J → 100 J → 10 J → 1 J hone se 3–4 levels mein hi energy bahut kam bachti hai!",
    },
    diagnosticQuestion: {
      English: "If grass stores 5,000 J of chemical energy, roughly how much energy reaches a deer (primary consumer) under the 10% law?",
      Hindi: "यदि घास में 5,000 J ऊर्जा है, तो 10% नियम के अनुसार हिरण (प्राथमिक उपभोक्ता) तक लगभग कितनी ऊर्जा पहुँचेगी?",
      Hinglish: "Agar grass mein 5,000 J energy hai, toh 10% law ke hisaab se deer (primary consumer) tak kitni energy pahunchegi?",
    },
    independentRetryPrompt: {
      English: "Try a fresh chain: if producers capture 2,000 J, calculate the energy available at the 2nd and 3rd trophic levels and explain where the rest goes.",
      Hindi: "यदि उत्पादकों के पास 2,000 J ऊर्जा है, तो दूसरे और तीसरे पोषी स्तर पर उपलब्ध ऊर्जा निकालिए और बताएँ शेष ऊर्जा कहाँ जाती है।",
      Hinglish: "Agar producers ke paas 2,000 J energy hai, toh 2nd aur 3rd trophic level par kitni energy milegi aur baaki kahan jati hai?",
    },
    correctiveStrategy: "visual_diagram",
    recommendedSimulationId: "biology-food-chain",
    ncertSourceRef: "NCERT Class 10 Science Ch. 13 Our Environment; Class 12 Biology Ch. 12 Ecosystem",
    incorrectReasoningPatterns: [
      /(?:\b(?:100%|all\s+(?:the\s+)?energy)\s+(?:is\s+)?(?:passed|transferred)\s+to\s+(?:the\s+)?next\s+(?:trophic\s+)?level|energy\s+(?:is\s+)?recycled\s+back\s+to\s+plants\b|(?:पूरी\s*100%\s*ऊर्जा\s*अगले\s*स्तर|ऊर्जा\s*वापस\s*पौधों\s*में\s*चक्रित)|\b(?:100%\s+energy\s+next\s+level|energy\s+recycle\s+ho\s+jati)\b)/i,
    ],
  },

  // ===========================================================================
  // ENGLISH, HINDI & SOCIAL SCIENCE (CLASSES 4–10)
  // ===========================================================================
  {
    id: "english-subject-verb-nearest-noun",
    classRange: [4, 10],
    subjectSlug: "english",
    chapterSlugs: ["grammar", "subject-verb-agreement", "tenses", "sentences"],
    topicKeywords: ["subject verb", "agreement", "singular", "plural", "is or are", "has or have"],
    concept: "Subject–Verb Agreement with Head Subject (Not Nearest Noun)",
    prerequisiteConcept: "Class 4–5 Identifying the True Subject vs. Prepositional Phrase",
    defaultRootCause: "reading_interpretation_error",
    commonMisconception:
      "Matching the verb to the noun closest to it (e.g., 'The box of apples ARE heavy') instead of the true head subject ('box').",
    correctConceptualModel:
      "Hide the prepositional phrase ('of apples') to find the true head subject: 'The box ... IS heavy' because 'box' is singular.",
    counterexample: {
      English:
        "Cover 'of apples' with your finger: you would never say 'The box are heavy'! The true subject is the single box, so the verb is 'is'.",
      Hindi:
        "'of apples' को ढक कर पढ़ें: आप कभी 'The box are heavy' नहीं कहेंगे! असली कर्ता एकवचन 'box' है, इसलिए क्रिया 'is' होगी।",
      Hinglish:
        "'of apples' ko hide karke padhein: aap kabhi 'The box are heavy' nahi bolenge! Real subject singular 'box' hai, isliye verb 'is' hoga.",
    },
    diagnosticQuestion: {
      English: "In 'A bouquet of yellow roses ___ on the table', which single word is the true subject — 'bouquet' or 'roses'?",
      Hindi: "'A bouquet of yellow roses ___ on the table' में असली कर्ता (subject) कौन-सा शब्द है — 'bouquet' या 'roses'?",
      Hinglish: "'A bouquet of yellow roses ___ on the table' mein real head subject kaunsa word hai — 'bouquet' ya 'roses'?",
    },
    independentRetryPrompt: {
      English: "Try a fresh sentence: choose 'is' or 'are' in 'The list of science experiments ___ ready', and identify the head subject.",
      Hindi: "नया वाक्य जाँचें: 'The list of science experiments ___ ready' में 'is' या 'are' चुनें और मुख्य कर्ता बताएँ।",
      Hinglish: "Fresh sentence try kijiye: 'The list of science experiments ___ ready' mein 'is' ya 'are' choose kijiye aur head subject batayiye.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: null,
    ncertSourceRef: "CBSE English Grammar (Classes 5–10 Subject–Verb Concord)",
    incorrectReasoningPatterns: [
      /(?:\b(?:apples|roses|students|books|experiments)\s+is\s+plural\s+so\s+(?:use\s+)?(?:are|were|have)\b|\bmatched\s+(?:the\s+)?verb\s+to\s+(?:the\s+)?(?:nearest|closest|last)\s+noun\b|(?:पास\s*वाले\s*बहुवचन\s*शब्द\s*के\s*अनुसार)|\b(?:paas\s+wale\s+plural\s+word\s+ke\s+hisaab\s+se)\b)/i,
    ],
  },
  {
    id: "hindi-karak-ne-intransitive-confusion",
    classRange: [5, 10],
    subjectSlug: "hindi",
    chapterSlugs: ["vyakaran", "karak", "kriya", "vakya"],
    topicKeywords: ["कारक", "ने", "सकर्मक", "अकर्मक", "कर्ता", "karak", "akarmak", "sakarmak"],
    concept: "भूतकाल में सकर्मक बनाम अकर्मक क्रिया के साथ 'ने' कारक का प्रयोग",
    prerequisiteConcept: "कक्षा 4–5 सकर्मक और अकर्मक क्रिया की पहचान",
    defaultRootCause: "language_comprehension_difficulty",
    commonMisconception:
      "अकर्मक क्रिया (जाना, सोना, हँसना) के साथ भूतकाल में 'ने' लगाना (जैसे 'राम ने गया' या 'मैंने सोया')।",
    correctConceptualModel:
      "हिंदी में सामान्य भूतकाल में कर्ता के साथ 'ने' केवल सकर्मक क्रियाओं (खाया, पढ़ा, लिखा) के साथ लगता है; अकर्मक क्रियाओं (गया, सोया, हँसा) के साथ 'ने' नहीं लगता।",
    counterexample: {
      English:
        "Compare 'Ram ne kitab padhi' (transitive — has object 'kitab') with 'Ram school gaya' (intransitive — never 'Ram ne school gaya').",
      Hindi:
        "तुलना कीजिए: 'राम ने किताब पढ़ी' (सकर्मक — कर्म 'किताब' है), लेकिन 'राम स्कूल गया' (अकर्मक — 'राम ने गया' अशुद्ध है)।",
      Hinglish:
        "Compare kijiye: 'Ram ne kitab padhi' (sakarmak — object 'kitab' hai), par 'Ram school gaya' (akarmak — 'Ram ne gaya' galat hota hai).",
    },
    diagnosticQuestion: {
      English: "In the verb 'sona' (to sleep), can you ask 'slept what?' and get a direct object, or is it intransitive (akarmak)?",
      Hindi: "'सोना' क्रिया से 'क्या सोया?' पूछने पर क्या कोई सीधा कर्म मिलता है, या यह अकर्मक क्रिया है?",
      Hinglish: "'Sona' kriya se 'kya soya?' poochhne par kya koi direct object milta hai, ya yeh akarmak kriya hai?",
    },
    independentRetryPrompt: {
      English: "Write two correct past-tense Hindi sentences: one using 'ne' with a transitive verb (padhna) and one without 'ne' using an intransitive verb (hasna).",
      Hindi: "दो शुद्ध भूतकाल वाक्य लिखिए: एक सकर्मक क्रिया ('पढ़ना') में 'ने' के साथ, और एक अकर्मक क्रिया ('हँसना') में बिना 'ने' के।",
      Hinglish: "Do correct Hindi past-tense sentences likhiye: ek sakarmak ('padhna') mein 'ne' ke saath, aur ek akarmak ('hasna') mein bina 'ne' ke.",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: null,
    ncertSourceRef: "NCERT Hindi Vyakaran Classes 6–10 (Kriya & Karak)",
    incorrectReasoningPatterns: [
      /(?:हर\s*भूतकाल\s*वाक्य\s*में\s*ने\s*लगता|राम\s*ने\s*गया|मैंने\s*सोया|उसने\s*हँसा|\b(?:har\s+past\s+tense\s+mein\s+ne\s+lagta|ram\s+ne\s+gaya|maine\s+soya)\b)/i,
    ],
  },
  {
    id: "social-science-latitude-longitude-swap",
    classRange: [6, 9],
    subjectSlug: "social-science",
    chapterSlugs: ["globe-latitudes-and-longitudes", "india-size-and-location", "geography"],
    topicKeywords: ["latitude", "longitude", "equator", "meridian", "prime meridian", "अक्षांश", "देशांतर"],
    concept: "Distinguishing Horizontal Latitudes from Vertical Longitudes",
    prerequisiteConcept: "Class 5 Compass Directions (North–South vs. East–West)",
    defaultRootCause: "conceptual_misunderstanding",
    commonMisconception:
      "Confusing horizontal parallels of latitude (measuring North/South of the Equator) with vertical meridians of longitude (measuring East/West of the Prime Meridian).",
    correctConceptualModel:
      "Latitudes ('lat' like a flat ladder) run East–West parallel to the Equator and measure angular distance North or South; Longitudes ('long' lines from pole to pole) run North–South and measure East or West and determine local time.",
    counterexample: {
      English:
        "All meridians of longitude meet at the North and South Poles like orange slices (so they are NOT parallel), whereas parallels of latitude stay evenly spaced like ladder rungs from the Equator to the poles!",
      Hindi:
        "देशांतर रेखाएँ संतरे की फाँकों की तरह उत्तरी और दक्षिणी ध्रुव पर मिलती हैं (समानांतर नहीं होतीं), जबकि अक्षांश रेखाएँ सीढ़ी के डंडों की तरह भूमध्य रेखा के समानांतर रहती हैं!",
      Hinglish:
        "Longitudes santre ki slices ki tarah North aur South Pole par milti hain (parallel nahi hoti), jabki latitudes ladder ke rungs ki tarah Equator ke parallel rehti hain!",
    },
    diagnosticQuestion: {
      English: "Which set of grid lines determines time zones across Earth — parallels of latitude or meridians of longitude?",
      Hindi: "पृथ्वी पर समय-क्षेत्र (time zones) किन रेखाओं से तय होते हैं — अक्षांश या देशांतर?",
      Hinglish: "Earth par time zones kis line se decide hote hain — latitudes ya longitudes?",
    },
    independentRetryPrompt: {
      English: "India lies at 8°4'N to 37°6'N and 68°7'E to 97°25'E: identify which pair is India's latitude extent and which is its longitude extent, and explain why.",
      Hindi: "भारत 8°4'N से 37°6'N और 68°7'E से 97°25'E के बीच है: बताएँ कौन-सा विस्तार अक्षांशीय है और कौन-सा देशांतरीय, और क्यों?",
      Hinglish: "India 8°4'N–37°6'N aur 68°7'E–97°25'E ke beech hai: batayiye kaunsa latitude extent hai aur kaunsa longitude extent, aur kyun?",
    },
    correctiveStrategy: "concept_comparison",
    recommendedSimulationId: null,
    ncertSourceRef: "NCERT Class 6 Geography Ch. 2 Globe: Latitudes and Longitudes; Class 9 India — Size and Location",
    incorrectReasoningPatterns: [
      /(?:\b(?:latitude(?:s)?\s+(?:run|go)\s+(?:vertically|north\s+to\s+south|pole\s+to\s+pole)|longitude(?:s)?\s+(?:are\s+)?(?:horizontal|parallel\s+to\s+(?:the\s+)?equator)|latitude\s+determines?\s+time\s+zones?)\b|(?:अक्षांश\s*ध्रुव\s*से\s*ध्रुव|देशांतर\s*भूमध्य\s*रेखा\s*के\s*समानांतर)|\b(?:latitude\s+pole\s+to\s+pole|longitude\s+equator\s+ke\s+parallel)\b)/i,
    ],
  },
];

// Validate every catalog entry against strict Zod schema at module load time
export const MISCONCEPTION_CATALOG: ReadonlyArray<MisconceptionCatalogEntry> =
  RAW_ENTRIES.map((entry) => {
    misconceptionKnowledgeEntrySchema.parse(entry);
    return entry;
  });

export function getLocalizedText(
  text: TrilingualText,
  language: LessonLanguage
): string {
  return text[language] ?? text.English;
}

export function getMisconceptionCatalogEntryById(
  id: string | null | undefined
): MisconceptionCatalogEntry | null {
  if (!id) return null;
  return MISCONCEPTION_CATALOG.find((entry) => entry.id === id) ?? null;
}

function normalizeSlugToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function subjectMatches(entrySubject: string, querySubject: string): boolean {
  const e = normalizeSlugToken(entrySubject);
  const q = normalizeSlugToken(querySubject);
  if (!q) return true;
  if (e === q) return true;
  // Science encompasses Physics, Chemistry, Biology across Classes 6–12
  const scienceFamily = new Set(["science", "physics", "chemistry", "biology", "evs"]);
  if (scienceFamily.has(e) && scienceFamily.has(q)) return true;
  const socialFamily = new Set(["social-science", "geography", "history", "civics", "political-science"]);
  if (socialFamily.has(e) && socialFamily.has(q)) return true;
  const mathFamily = new Set(["mathematics", "maths", "math"]);
  if (mathFamily.has(e) && mathFamily.has(q)) return true;
  return false;
}

/**
 * Finds the best matching misconception knowledge-library entry when student
 * reasoning explicitly matches an entry's trilingual reasoning detector,
 * enforcing strict curriculum subject isolation (`AUDIT-08`) and class/context
 * relevance so language or humanities text never triggers STEM misconceptions.
 */
export function matchMisconceptionByReasoning(params: {
  normalizedReasoning: string;
  question?: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  classNumber?: number;
}): MisconceptionCatalogEntry | null {
  const r = params.normalizedReasoning.trim();
  if (r.length < 4) return null;

  const hasSubject = Boolean(params.subject && params.subject.trim().length > 0);
  const contextLower = `${params.subject ?? ""} ${params.chapter ?? ""} ${params.topic ?? ""} ${params.question ?? ""}`.toLowerCase();
  const chapterSlug = normalizeSlugToken(params.chapter ?? "");

  let best: { entry: MisconceptionCatalogEntry; score: number } | null = null;

  for (const entry of MISCONCEPTION_CATALOG) {
    // AUDIT-08 Hard Subject Gate: when subject context is known, NEVER cross-match
    // into an unrelated subject family (e.g., English prose -> Physics gravity).
    if (hasSubject && !subjectMatches(entry.subjectSlug, params.subject!)) {
      continue;
    }

    const matchedPattern = entry.incorrectReasoningPatterns.some((re) => re.test(r));
    if (!matchedPattern) continue;

    const chapterMatched = Boolean(
      chapterSlug &&
        entry.chapterSlugs.some(
          (cs) => chapterSlug.includes(cs) || cs.includes(chapterSlug)
        )
    );
    const topicKeywordMatched = entry.topicKeywords.some((kw) =>
      contextLower.includes(kw.toLowerCase())
    );

    // Guard against far-out-of-band grade matches when no explicit chapter/topic match exists
    if (
      typeof params.classNumber === "number" &&
      !chapterMatched &&
      !topicKeywordMatched &&
      (params.classNumber < entry.classRange[0] - 3 ||
        params.classNumber > entry.classRange[1] + 3)
    ) {
      continue;
    }

    // If neither subject nor chapter/topic/question aligns with the concept when
    // explicit topic/chapter context was provided, avoid false positives on shared words
    const hasTopicContext = Boolean(
      (params.chapter && params.chapter.trim()) ||
        (params.topic && params.topic.trim())
    );
    if (!hasSubject && hasTopicContext && !chapterMatched && !topicKeywordMatched) {
      continue;
    }

    let score = 10;
    if (hasSubject && subjectMatches(entry.subjectSlug, params.subject!)) {
      score += 4;
    }
    if (chapterMatched) {
      score += 4;
    }
    if (topicKeywordMatched) {
      score += 3;
    }
    if (
      typeof params.classNumber === "number" &&
      params.classNumber >= entry.classRange[0] &&
      params.classNumber <= entry.classRange[1]
    ) {
      score += 2;
    }

    if (!best || score > best.score) {
      best = { entry, score };
    }
  }

  return best?.entry ?? null;
}

/**
 * Finds the closest topic-relevant misconception entry for contextual scaffolding
 * (used ONLY when recurrence or verified diagnosis already established a need —
 * NEVER used to fabricate a misconception on a single unreasoned wrong answer!).
 */
export function findTopicRelevantMisconceptionEntry(params: {
  subject?: string;
  chapter?: string;
  topic?: string;
  question?: string;
  classNumber?: number;
}): MisconceptionCatalogEntry | null {
  const contextLower = `${params.chapter ?? ""} ${params.topic ?? ""} ${params.question ?? ""}`.toLowerCase();
  const chapterSlug = normalizeSlugToken(params.chapter ?? "");

  let best: { entry: MisconceptionCatalogEntry; score: number } | null = null;

  for (const entry of MISCONCEPTION_CATALOG) {
    if (params.subject && !subjectMatches(entry.subjectSlug, params.subject)) {
      continue;
    }

    let score = 0;
    if (
      chapterSlug &&
      entry.chapterSlugs.some((cs) => chapterSlug.includes(cs) || cs.includes(chapterSlug))
    ) {
      score += 5;
    }
    const kwHits = entry.topicKeywords.filter((kw) =>
      contextLower.includes(kw.toLowerCase())
    ).length;
    score += kwHits * 3;

    if (
      typeof params.classNumber === "number" &&
      params.classNumber >= entry.classRange[0] &&
      params.classNumber <= entry.classRange[1]
    ) {
      score += 1;
    }

    if (score >= 5 && (!best || score > best.score)) {
      best = { entry, score };
    }
  }

  return best?.entry ?? null;
}
