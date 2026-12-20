import type { SimulationKind } from "@/lib/whiteboard/sceneTypes";

export type SimulationDomain = "mathematics" | "physics" | "chemistry" | "biology";

export type InteractiveSimulationId =
  | "math-fractions"
  | "math-geometry"
  | "math-angles"
  | "math-area-perimeter"
  | "math-algebra"
  | "math-graphs"
  | "math-probability"
  | "physics-motion"
  | "physics-force"
  | "physics-electricity"
  | "physics-electrostatics"
  | "physics-magnetism"
  | "physics-light"
  | "physics-waves"
  | "chemistry-atomic"
  | "chemistry-reactions"
  | "chemistry-molecules"
  | "chemistry-periodic"
  | "biology-cell"
  | "biology-human-body"
  | "biology-photosynthesis"
  | "biology-food-chain";

export interface SimulationControlSpec {
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  valueLabels?: Record<number, string>;
}

export interface InteractiveSimulationSpec {
  id: InteractiveSimulationId;
  domain: SimulationDomain;
  title: string;
  ncertTopicTag: string;
  formulaLabel: string;
  instructions: string;
  challengePrompt: string;
  legacyBoardKinds: SimulationKind[];
  controls: SimulationControlSpec[];
}

export interface SimulationEvaluationResult {
  metrics: Array<{ label: string; value: string; highlight?: boolean }>;
  causeAndEffectSummary: string;
  challengeSatisfied: boolean;
  challengeFeedback: string;
}

export const INTERACTIVE_SIMULATION_CATALOG: Record<
  InteractiveSimulationId,
  InteractiveSimulationSpec
> = {
  "math-fractions": {
    id: "math-fractions",
    domain: "mathematics",
    title: "Interactive Fraction Builder",
    ncertTopicTag: "NCERT Math • Fractions & Equal Shares",
    formulaLabel: "Fraction = Numerator / Denominator",
    instructions:
      "Adjust total equal parts (denominator) and shaded parts (numerator) to compare slice sizes.",
    challengePrompt: "Create an equivalent fraction to 1/2 using 4 or more equal parts.",
    legacyBoardKinds: ["fraction-split"],
    controls: [
      { key: "numerator", label: "Shaded Parts (Numerator)", min: 1, max: 12, step: 1, defaultValue: 3 },
      { key: "denominator", label: "Total Equal Parts (Denominator)", min: 2, max: 12, step: 1, defaultValue: 4 },
    ],
  },
  "math-geometry": {
    id: "math-geometry",
    domain: "mathematics",
    title: "2D Polygon & Shape Explorer",
    ncertTopicTag: "NCERT Math • Basic Geometric Shapes",
    formulaLabel: "Interior Angle Sum = (n − 2) × 180°",
    instructions:
      "Change the number of equal sides (3 to 8) and side length to inspect symmetry and angle sums.",
    challengePrompt: "Build a regular 4-sided Square with side length 6 cm.",
    legacyBoardKinds: ["square-draw"],
    controls: [
      { key: "sides", label: "Number of Sides (n)", min: 3, max: 8, step: 1, defaultValue: 4 },
      { key: "length", label: "Side Length", unit: "cm", min: 2, max: 10, step: 1, defaultValue: 5 },
    ],
  },
  "math-angles": {
    id: "math-angles",
    domain: "mathematics",
    title: "Interactive Protractor & Angle Lab",
    ncertTopicTag: "NCERT Math • Lines and Angles",
    formulaLabel: "Acute < 90° | Right = 90° | Obtuse 91°–179° | Straight = 180°",
    instructions:
      "Rotate the ray angle from 15° to 180° to classify acute, right, obtuse, and straight angles.",
    challengePrompt: "Rotate the ray to form an exact Right Angle (90°).",
    legacyBoardKinds: ["angle-rotate"],
    controls: [
      { key: "angle", label: "Ray Angle", unit: "°", min: 15, max: 180, step: 5, defaultValue: 55 },
    ],
  },
  "math-area-perimeter": {
    id: "math-area-perimeter",
    domain: "mathematics",
    title: "Area & Perimeter Grid Builder",
    ncertTopicTag: "NCERT Math • Perimeter and Area",
    formulaLabel: "Area = L × W • Perimeter = 2(L + W)",
    instructions:
      "Resize length and width to see how boundary length (perimeter) differs from inside tiles (area).",
    challengePrompt: "Build a rectangle whose Area is 24 sq units.",
    legacyBoardKinds: ["square-draw", "multiplication-array"],
    controls: [
      { key: "length", label: "Length (L)", unit: "units", min: 1, max: 10, step: 1, defaultValue: 5 },
      { key: "width", label: "Width (W)", unit: "units", min: 1, max: 8, step: 1, defaultValue: 4 },
    ],
  },
  "math-algebra": {
    id: "math-algebra",
    domain: "mathematics",
    title: "Algebra Equation Balance (2x + b = c)",
    ncertTopicTag: "NCERT Math • Simple & Linear Equations",
    formulaLabel: "LHS = 2x + b must equal RHS = c",
    instructions:
      "Adjust the value of x to balance both pans of the equation beam evenly.",
    challengePrompt: "Find the value of x that balances 2x + 4 = 14.",
    legacyBoardKinds: ["number-transform"],
    controls: [
      { key: "x", label: "Trial Value of x", min: 0, max: 12, step: 1, defaultValue: 3 },
      { key: "b", label: "Constant b", min: 0, max: 10, step: 1, defaultValue: 4 },
      { key: "c", label: "Target RHS c", min: 4, max: 24, step: 2, defaultValue: 14 },
    ],
  },
  "math-graphs": {
    id: "math-graphs",
    domain: "mathematics",
    title: "Coordinate Graph Plotter (y = mx + c)",
    ncertTopicTag: "NCERT Math • Linear Equations & Coordinate Geometry",
    formulaLabel: "y = m·x + c",
    instructions:
      "Adjust slope (m) and y-intercept (c) to observe line steepness, direction, and axis intercepts.",
    challengePrompt: "Create a line with positive slope m = 2 passing through y-intercept c = 1.",
    legacyBoardKinds: ["graph-plot"],
    controls: [
      { key: "m", label: "Slope (m)", min: -3, max: 3, step: 1, defaultValue: 1 },
      { key: "c", label: "y-Intercept (c)", min: -4, max: 4, step: 1, defaultValue: 1 },
    ],
  },
  "math-probability": {
    id: "math-probability",
    domain: "mathematics",
    title: "Probability Marble Jar Simulator",
    ncertTopicTag: "NCERT Math • Probability",
    formulaLabel: "P(E) = Favourable Outcomes / Total Outcomes",
    instructions:
      "Adjust cyan and amber marbles to compare theoretical probability P(Cyan) as ratios change.",
    challengePrompt: "Set the jar so theoretical probability P(Cyan) is exactly 50% (1/2).",
    legacyBoardKinds: ["number-transform"],
    controls: [
      { key: "favorable", label: "Cyan Marbles", min: 1, max: 10, step: 1, defaultValue: 3 },
      { key: "other", label: "Amber Marbles", min: 1, max: 10, step: 1, defaultValue: 5 },
    ],
  },
  "physics-motion": {
    id: "physics-motion",
    domain: "physics",
    title: "Uniform Acceleration Kinematics Lab",
    ncertTopicTag: "NCERT Physics • Motion & Equations of Kinematics",
    formulaLabel: "v = u + at • s = ut + ½at²",
    instructions:
      "Change initial velocity u, acceleration a, and time t to see final speed and distance covered.",
    challengePrompt: "Reach a final velocity v of at least 20 m/s.",
    legacyBoardKinds: ["motion-kinematics"],
    controls: [
      { key: "u", label: "Initial Velocity (u)", unit: "m/s", min: 0, max: 15, step: 1, defaultValue: 4 },
      { key: "a", label: "Acceleration (a)", unit: "m/s²", min: 0, max: 6, step: 1, defaultValue: 2 },
      { key: "t", label: "Time (t)", unit: "s", min: 1, max: 8, step: 1, defaultValue: 4 },
    ],
  },
  "physics-force": {
    id: "physics-force",
    domain: "physics",
    title: "Newton's Second Law Force & Friction Lab",
    ncertTopicTag: "NCERT Physics • Force and Laws of Motion",
    formulaLabel: "F_net = F_applied − f_friction • a = F_net / m",
    instructions:
      "Adjust applied push, friction, and object mass to test when net force creates acceleration.",
    challengePrompt: "Achieve an acceleration of exactly 4.0 m/s².",
    legacyBoardKinds: ["motion-kinematics"],
    controls: [
      { key: "appliedForce", label: "Applied Force", unit: "N", min: 0, max: 50, step: 2, defaultValue: 14 },
      { key: "friction", label: "Friction Force", unit: "N", min: 0, max: 20, step: 2, defaultValue: 4 },
      { key: "mass", label: "Mass (m)", unit: "kg", min: 1, max: 10, step: 1, defaultValue: 5 },
    ],
  },
  "physics-electricity": {
    id: "physics-electricity",
    domain: "physics",
    title: "Interactive Ohm's Law Circuit Lab",
    ncertTopicTag: "NCERT Science/Physics • Electricity (V = I × R)",
    formulaLabel: "I = V / R • P = V × I",
    instructions:
      "Toggle the circuit switch and vary battery voltage (V) or resistance (R) to observe current and bulb brightness.",
    challengePrompt: "Close the switch and tune V and R to produce a current of exactly 2.0 A.",
    legacyBoardKinds: ["circuit-current"],
    controls: [
      { key: "switchClosed", label: "Circuit Switch", min: 0, max: 1, step: 1, defaultValue: 1, valueLabels: { 0: "OPEN", 1: "CLOSED" } },
      { key: "voltage", label: "Battery Voltage (V)", unit: "V", min: 2, max: 24, step: 2, defaultValue: 12 },
      { key: "resistance", label: "Resistance (R)", unit: "Ω", min: 2, max: 20, step: 2, defaultValue: 12 },
    ],
  },
  "physics-electrostatics": {
    id: "physics-electrostatics",
    domain: "physics",
    title: "Coulomb's Law & Electric Field Simulator",
    ncertTopicTag: "NCERT Physics Class 12 • Electric Charges and Fields",
    formulaLabel: "F = k · |q₁q₂| / r²",
    instructions:
      "Vary charge signs/magnitudes (q₁, q₂) and separation r to verify attraction, repulsion, and the 1/r² law.",
    challengePrompt: "Double distance r from 1 m to 2 m and verify the force drops to 1/4th.",
    legacyBoardKinds: ["electrostatics-field"],
    controls: [
      { key: "q1", label: "Charge q₁", unit: "μC", min: -5, max: 5, step: 1, defaultValue: 3 },
      { key: "q2", label: "Charge q₂", unit: "μC", min: -5, max: 5, step: 1, defaultValue: -2 },
      { key: "distance", label: "Separation (r)", unit: "m", min: 1, max: 5, step: 1, defaultValue: 1 },
    ],
  },
  "physics-magnetism": {
    id: "physics-magnetism",
    domain: "physics",
    title: "Magnetic Poles & Dipole Field Lab",
    ncertTopicTag: "NCERT Science/Physics • Magnetism",
    formulaLabel: "Axial Dipole Field (far-field r ≫ L): B(r) / B(1 cm) = 1 / r³ • Unlike poles attract",
    instructions:
      "Flip the facing pole and vary axial distance r to compare pole interaction and the illustrative far-field axial dipole field index (B ∝ 1/r³).",
    challengePrompt: "Set facing poles to attract (N facing S) at close axial distance (r ≤ 2 cm).",
    legacyBoardKinds: ["electrostatics-field"],
    controls: [
      { key: "facingPole", label: "Right Magnet Facing Pole", min: 0, max: 1, step: 1, defaultValue: 1, valueLabels: { 0: "South (Unlike → Attract)", 1: "North (Like → Repel)" } },
      { key: "distance", label: "Axial Distance (r)", unit: "cm", min: 1, max: 6, step: 1, defaultValue: 4 },
    ],
  },
  "physics-light": {
    id: "physics-light",
    domain: "physics",
    title: "Light Reflection & Refraction Ray Bench",
    ncertTopicTag: "NCERT Science/Physics • Light Reflection & Refraction",
    formulaLabel: "θ_r = θ_i • n₁ sin(θ_i) = n₂ sin(θ_t)",
    instructions:
      "Adjust angle of incidence and switch between Mirror, Water (n=1.33), and Glass (n=1.50).",
    challengePrompt: "Observe bending toward the normal in Glass (n = 1.50) at θ_i = 45°.",
    legacyBoardKinds: ["angle-rotate"],
    controls: [
      { key: "incidence", label: "Angle of Incidence (θ_i)", unit: "°", min: 10, max: 75, step: 5, defaultValue: 30 },
      { key: "medium", label: "Second Medium", min: 0, max: 2, step: 1, defaultValue: 1, valueLabels: { 0: "Plane Mirror", 1: "Water (n=1.33)", 2: "Glass (n=1.50)" } },
    ],
  },
  "physics-waves": {
    id: "physics-waves",
    domain: "physics",
    title: "Transverse Wave Lab (v = f·λ)",
    ncertTopicTag: "NCERT Science/Physics • Sound & Waves",
    formulaLabel: "Wave Speed v = f × λ",
    instructions:
      "Tune frequency (f) and amplitude (A) to observe wavelength compression and wave energy.",
    challengePrompt: "Increase frequency to 4 Hz and observe wavelength λ shrinking to half of 2 Hz.",
    legacyBoardKinds: ["graph-plot"],
    controls: [
      { key: "frequency", label: "Frequency (f)", unit: "Hz", min: 1, max: 6, step: 1, defaultValue: 2 },
      { key: "amplitude", label: "Amplitude (A)", unit: "cm", min: 1, max: 5, step: 1, defaultValue: 3 },
    ],
  },
  "chemistry-atomic": {
    id: "chemistry-atomic",
    domain: "chemistry",
    title: "Bohr Atomic Shell Explorer (Z = 1 to 18)",
    ncertTopicTag: "NCERT Chemistry • Structure of the Atom",
    formulaLabel: "General Shell Max Capacity (2n²): K=2, L=8, M=18 • First-18 Filling Pattern (Z=1–18): 2, 8, 8",
    instructions:
      "Slide Atomic Number (Z) from Hydrogen (1) to Argon (18). Note: general 2n² capacity gives M = 18, while the first 18 elements stop at 8 in the outermost shell (2, 8, 8) before shell N begins at Z=19.",
    challengePrompt: "Select Carbon (Z = 6) or Oxygen (Z = 8) and inspect its K and L shell distribution.",
    legacyBoardKinds: ["chemistry-reaction"],
    controls: [
      { key: "atomicNumber", label: "Atomic Number (Z)", min: 1, max: 18, step: 1, defaultValue: 3 },
    ],
  },
  "chemistry-reactions": {
    id: "chemistry-reactions",
    domain: "chemistry",
    title: "Chemical Equation Balancer (H₂ + O₂ → H₂O)",
    ncertTopicTag: "NCERT Chemistry • Chemical Reactions & Equations",
    formulaLabel: "Law of Conservation of Mass: Atoms(LHS) = Atoms(RHS)",
    instructions:
      "Adjust stoichiometric coefficients for H₂, O₂, and H₂O until Hydrogen and Oxygen atoms match on both sides.",
    challengePrompt: "Balance the equation cleanly (2 H₂ + 1 O₂ → 2 H₂O).",
    legacyBoardKinds: ["chemistry-reaction"],
    controls: [
      { key: "h2", label: "Coefficient of H₂", min: 1, max: 4, step: 1, defaultValue: 1 },
      { key: "o2", label: "Coefficient of O₂", min: 1, max: 3, step: 1, defaultValue: 1 },
      { key: "h2o", label: "Coefficient of H₂O", min: 1, max: 4, step: 1, defaultValue: 1 },
    ],
  },
  "chemistry-molecules": {
    id: "chemistry-molecules",
    domain: "chemistry",
    title: "Molecular Bonding & Geometry Studio",
    ncertTopicTag: "NCERT Chemistry • Chemical Bonding & Carbon Compounds",
    formulaLabel: "Covalent (Shared e⁻) vs Ionic (Transferred e⁻)",
    instructions:
      "Switch between H₂O, CO₂, CH₄, and NaCl to compare bond types, shapes, and bond angles.",
    challengePrompt: "Inspect CH₄ (Methane) to see its 4 single covalent bonds.",
    legacyBoardKinds: ["chemistry-reaction"],
    controls: [
      { key: "moleculeIdx", label: "Select Molecule", min: 0, max: 3, step: 1, defaultValue: 0, valueLabels: { 0: "H₂O (Water)", 1: "CO₂ (Carbon Dioxide)", 2: "CH₄ (Methane)", 3: "NaCl (Sodium Chloride)" } },
    ],
  },
  "chemistry-periodic": {
    id: "chemistry-periodic",
    domain: "chemistry",
    title: "Periodic Table Trends Explorer",
    ncertTopicTag: "NCERT Chemistry • Classification of Elements",
    formulaLabel: "Same Group ≈ Similar valence trend & properties (Group 18 exception: He has 2 e⁻, Ne/Ar have 8 e⁻) • Same Period = Same occupied shells",
    instructions:
      "Explore Periods 1–3 across Groups to compare valence configurations, chemical families, and Group 18 noble gases (including Helium's 2-electron K-shell exception).",
    challengePrompt: "Find a Group 18 Noble Gas with zero valency (He, Ne, or Ar).",
    legacyBoardKinds: ["chemistry-reaction"],
    controls: [
      { key: "atomicNumber", label: "Element Z (1–18)", min: 1, max: 18, step: 1, defaultValue: 11 },
    ],
  },
  "biology-cell": {
    id: "biology-cell",
    domain: "biology",
    title: "Interactive Plant vs Animal Cell Explorer",
    ncertTopicTag: "NCERT Biology • Fundamental Unit of Life",
    formulaLabel: "Plant Cell adds Cell Wall + Chloroplast + Large Vacuole",
    instructions:
      "Toggle between Plant and Animal cells and inspect each organelle's NCERT function.",
    challengePrompt: "Switch to Plant Cell and inspect the Chloroplast.",
    legacyBoardKinds: ["cell-diagram"],
    controls: [
      { key: "cellType", label: "Cell Type", min: 0, max: 1, step: 1, defaultValue: 0, valueLabels: { 0: "Plant Cell", 1: "Animal Cell" } },
      { key: "organelleIdx", label: "Inspect Organelle", min: 0, max: 4, step: 1, defaultValue: 0, valueLabels: { 0: "Nucleus", 1: "Mitochondria", 2: "Cell Membrane", 3: "Chloroplast / Ribosome", 4: "Cell Wall / Lysosome" } },
    ],
  },
  "biology-human-body": {
    id: "biology-human-body",
    domain: "biology",
    title: "Human Heart & Double Circulation Lab",
    ncertTopicTag: "NCERT Biology • Life Processes (Transportation)",
    formulaLabel: "Cardiac Output = Heart Rate × Stroke Volume",
    instructions:
      "Adjust body activity level (Rest → Brisk Walk → Sprint) to see how heart rate increases oxygen delivery.",
    challengePrompt: "Observe oxygenated blood circulation during brisk exercise (120+ BPM).",
    legacyBoardKinds: ["heart-pump"],
    controls: [
      { key: "bpm", label: "Heart Rate", unit: "BPM", min: 60, max: 160, step: 10, defaultValue: 72 },
    ],
  },
  "biology-photosynthesis": {
    id: "biology-photosynthesis",
    domain: "biology",
    title: "Photosynthesis Limiting Factors Lab",
    ncertTopicTag: "NCERT Biology • Nutrition in Plants",
    formulaLabel: "6CO₂ + 6H₂O + Sunlight → C₆H₁₂O₆ + 6O₂",
    instructions:
      "Vary sunlight, CO₂, and water supply to discover how the lowest factor limits glucose and O₂ production.",
    challengePrompt: "Raise Sunlight, CO₂, and Water all above 70% to reach optimal photosynthesis rate.",
    legacyBoardKinds: ["plant-photosynthesis"],
    controls: [
      { key: "sunlight", label: "Sunlight Intensity", unit: "%", min: 0, max: 100, step: 10, defaultValue: 70 },
      { key: "co2", label: "CO₂ Level", unit: "%", min: 0, max: 100, step: 10, defaultValue: 60 },
      { key: "water", label: "Water Supply", unit: "%", min: 0, max: 100, step: 10, defaultValue: 80 },
    ],
  },
  "biology-food-chain": {
    id: "biology-food-chain",
    domain: "biology",
    title: "Ecosystem Food Chain & 10% Energy Law",
    ncertTopicTag: "NCERT Biology • Our Environment",
    formulaLabel: "Illustrative NCERT 10% Rule: ~10% Energy Transfers to Next Trophic Level",
    instructions:
      "Adjust Producer energy (kJ) in this simplified illustrative ecological pyramid to see why food chains rarely exceed 4–5 trophic levels.",
    challengePrompt: "Set Producer energy to 10,000 kJ and verify Tertiary Consumers get 10 kJ.",
    legacyBoardKinds: ["plant-photosynthesis"],
    controls: [
      { key: "producerKj", label: "Producer Energy", unit: "kJ", min: 1000, max: 20000, step: 1000, defaultValue: 4000 },
    ],
  },
};

const ELEMENTS_1_TO_18: Array<{
  z: number;
  symbol: string;
  name: string;
  group: number;
  period: number;
  metalType: "Metal" | "Metalloid" | "Non-metal" | "Noble Gas";
}> = [
  { z: 1, symbol: "H", name: "Hydrogen", group: 1, period: 1, metalType: "Non-metal" },
  { z: 2, symbol: "He", name: "Helium", group: 18, period: 1, metalType: "Noble Gas" },
  { z: 3, symbol: "Li", name: "Lithium", group: 1, period: 2, metalType: "Metal" },
  { z: 4, symbol: "Be", name: "Beryllium", group: 2, period: 2, metalType: "Metal" },
  { z: 5, symbol: "B", name: "Boron", group: 13, period: 2, metalType: "Metalloid" },
  { z: 6, symbol: "C", name: "Carbon", group: 14, period: 2, metalType: "Non-metal" },
  { z: 7, symbol: "N", name: "Nitrogen", group: 15, period: 2, metalType: "Non-metal" },
  { z: 8, symbol: "O", name: "Oxygen", group: 16, period: 2, metalType: "Non-metal" },
  { z: 9, symbol: "F", name: "Fluorine", group: 17, period: 2, metalType: "Non-metal" },
  { z: 10, symbol: "Ne", name: "Neon", group: 18, period: 2, metalType: "Noble Gas" },
  { z: 11, symbol: "Na", name: "Sodium", group: 1, period: 3, metalType: "Metal" },
  { z: 12, symbol: "Mg", name: "Magnesium", group: 2, period: 3, metalType: "Metal" },
  { z: 13, symbol: "Al", name: "Aluminium", group: 13, period: 3, metalType: "Metal" },
  { z: 14, symbol: "Si", name: "Silicon", group: 14, period: 3, metalType: "Metalloid" },
  { z: 15, symbol: "P", name: "Phosphorus", group: 15, period: 3, metalType: "Non-metal" },
  { z: 16, symbol: "S", name: "Sulfur", group: 16, period: 3, metalType: "Non-metal" },
  { z: 17, symbol: "Cl", name: "Chlorine", group: 17, period: 3, metalType: "Non-metal" },
  { z: 18, symbol: "Ar", name: "Argon", group: 18, period: 3, metalType: "Noble Gas" },
];

export function getDefaultSimulationParams(
  id: InteractiveSimulationId
): Record<string, number> {
  const spec = INTERACTIVE_SIMULATION_CATALOG[id];
  const out: Record<string, number> = {};
  for (const c of spec.controls) {
    out[c.key] = c.defaultValue;
  }
  return out;
}

export function getElementInfo(z: number) {
  const clamped = Math.max(1, Math.min(18, Math.round(z)));
  const el = ELEMENTS_1_TO_18[clamped - 1];
  // Simplified first-18-element shell filling (K=2, L=8, M up to 8 for Z=1..18)
  const k = Math.min(2, clamped);
  const l = Math.min(8, Math.max(0, clamped - 2));
  const m = Math.max(0, clamped - 10);
  const shells = [k, l, m].filter((v, idx) => idx === 0 || v > 0);
  const valence = shells[shells.length - 1];
  const valency =
    el.metalType === "Noble Gas" ? 0 : valence <= 4 ? valence : 8 - valence;
  return {
    ...el,
    shells,
    generalShellCapacities2n2: { K: 2, L: 8, M: 18 } as const,
    first18OuterRule: "2, 8, 8 (for Z=1–18)" as const,
    isGroup18DupletException: el.z === 2,
    valence,
    valency,
  };
}

export interface SimulationChallengeTracker {
  wasInitiallySatisfied: boolean;
  hasUserInteracted: boolean;
  wasPreviouslySatisfied: boolean;
  completedByUserTransition: boolean;
}

export function createSimulationChallengeTracker(
  initialSatisfied: boolean
): SimulationChallengeTracker {
  return {
    wasInitiallySatisfied: initialSatisfied,
    hasUserInteracted: false,
    wasPreviouslySatisfied: initialSatisfied,
    completedByUserTransition: false,
  };
}

/**
 * Pure transition tracker ensuring a simulation challenge only awards completion
 * when a student actively transitions from an unsatisfied state to a satisfied state.
 * Unrelated parameter tweaks on an already-satisfied state never emit duplicate/false completions.
 */
export function advanceSimulationChallengeTracker(
  prev: SimulationChallengeTracker,
  nextSatisfied: boolean,
  isUserInteraction: boolean
): { next: SimulationChallengeTracker; newlyCompleted: boolean } {
  if (!isUserInteraction) {
    return { next: prev, newlyCompleted: false };
  }
  const newlyCompleted =
    !prev.completedByUserTransition &&
    !prev.wasPreviouslySatisfied &&
    nextSatisfied;

  return {
    newlyCompleted,
    next: {
      wasInitiallySatisfied: prev.wasInitiallySatisfied,
      hasUserInteracted: true,
      wasPreviouslySatisfied: nextSatisfied,
      completedByUserTransition: prev.completedByUserTransition || newlyCompleted,
    },
  };
}

/**
 * Pure deterministic physics / math / chemistry / biology computation engine
 * behind the interactive simulation framework.
 */
export function evaluateSimulationState(
  id: InteractiveSimulationId,
  rawParams: Record<string, number>
): SimulationEvaluationResult {
  const defaults = getDefaultSimulationParams(id);
  const p = { ...defaults, ...rawParams };

  switch (id) {
    case "math-fractions": {
      const den = Math.max(2, Math.min(12, Math.round(p.denominator)));
      const num = Math.max(1, Math.min(den, Math.round(p.numerator)));
      const pct = Math.round((num / den) * 100);
      const isHalfEquiv = num * 2 === den && den >= 4;
      return {
        metrics: [
          { label: "Fraction", value: `${num} / ${den}`, highlight: true },
          { label: "Each Slice", value: `1 / ${den}` },
          { label: "Percentage", value: `${pct}%` },
        ],
        causeAndEffectSummary:
          den >= 6
            ? `Dividing into ${den} equal slices makes each 1/${den} slice smaller; ${num} shaded slices cover ${pct}% of one whole.`
            : `${num} out of ${den} equal parts represent ${pct}% of one whole.`,
        challengeSatisfied: isHalfEquiv,
        challengeFeedback: isHalfEquiv
          ? `Spot on! ${num}/${den} equals 1/2 (50% of the whole).`
          : `Currently ${num}/${den} (${pct}%). Try matching half of ${den} equal slices!`,
      };
    }

    case "math-geometry": {
      const n = Math.max(3, Math.min(8, Math.round(p.sides)));
      const side = Math.max(1, p.length);
      const names: Record<number, string> = {
        3: "Triangle",
        4: "Square",
        5: "Pentagon",
        6: "Hexagon",
        7: "Heptagon",
        8: "Octagon",
      };
      const sumAngles = (n - 2) * 180;
      const eachAngle = Math.round((sumAngles / n) * 10) / 10;
      const perimeter = n * side;
      const hit = n === 4 && side === 6;
      return {
        metrics: [
          { label: "Shape", value: names[n] ?? `${n}-gon`, highlight: true },
          { label: "Interior Sum", value: `${sumAngles}°` },
          { label: "Each Angle", value: `${eachAngle}°` },
          { label: "Perimeter", value: `${perimeter} cm` },
        ],
        causeAndEffectSummary: `A regular ${names[n]} has ${n} equal sides (${side} cm each), ${n} vertices, and interior angle sum ${sumAngles}°.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? "Excellent! A Square has 4 equal sides of 6 cm, 90° corners, and perimeter 24 cm."
          : "Adjust Sides to 4 and Side Length to 6 cm to complete the challenge.",
      };
    }

    case "math-angles": {
      const deg = Math.max(15, Math.min(180, Math.round(p.angle)));
      const kind =
        deg < 90
          ? "Acute Angle"
          : deg === 90
            ? "Right Angle"
            : deg < 180
              ? "Obtuse Angle"
              : "Straight Angle";
      const supplement = 180 - deg;
      const complement = deg <= 90 ? `${90 - deg}°` : "None (> 90°)";
      const hit = deg === 90;
      return {
        metrics: [
          { label: "Angle", value: `${deg}°`, highlight: true },
          { label: "Type", value: kind, highlight: true },
          { label: "Complement", value: complement },
          { label: "Supplement", value: `${supplement}°` },
        ],
        causeAndEffectSummary: `${deg}° is a ${kind}. Its supplementary pair is ${supplement}° because ${deg}° + ${supplement}° = 180°.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? "Perfect 90° Right Angle — the two rays are perpendicular!"
          : `Currently ${deg}° (${kind}). Rotate to exactly 90° for a Right Angle.`,
      };
    }

    case "math-area-perimeter": {
      const L = Math.max(1, Math.round(p.length));
      const W = Math.max(1, Math.round(p.width));
      const area = L * W;
      const perim = 2 * (L + W);
      const hit = area === 24;
      return {
        metrics: [
          { label: "Area (L × W)", value: `${area} sq units`, highlight: true },
          { label: "Perimeter", value: `${perim} units` },
          { label: "Shape", value: L === W ? "Square" : "Rectangle" },
        ],
        causeAndEffectSummary: `A ${L} × ${W} grid encloses ${area} unit squares inside a boundary of ${perim} units.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Nice! ${L} × ${W} = 24 sq units (Perimeter = ${perim} units).`
          : `Current area is ${area} sq units. Try combinations like 6×4 or 8×3 to reach 24!`,
      };
    }

    case "math-algebra": {
      const lhs = 2 * p.x + p.b;
      const rhs = p.c;
      const diff = lhs - rhs;
      const balanced = diff === 0;
      const exactSol = (rhs - p.b) / 2;
      return {
        metrics: [
          { label: "LHS (2x + b)", value: String(lhs), highlight: true },
          { label: "RHS (c)", value: String(rhs), highlight: true },
          { label: "Balance", value: balanced ? "Balanced (=)" : diff > 0 ? "LHS Heavier" : "RHS Heavier" },
        ],
        causeAndEffectSummary: balanced
          ? `x = ${p.x} balances 2(${p.x}) + ${p.b} = ${rhs} perfectly!`
          : `With x = ${p.x}, LHS = ${lhs} while RHS = ${rhs}. ${diff > 0 ? "Try a smaller x." : "Try a larger x."}`,
        challengeSatisfied: balanced,
        challengeFeedback: balanced
          ? `Equation solved! x = ${exactSol} satisfies 2x + ${p.b} = ${rhs}.`
          : `Scale tilts by ${Math.abs(diff)}. Adjust x until LHS equals ${rhs}.`,
      };
    }

    case "math-graphs": {
      const m = p.m;
      const c = p.c;
      const yAt2 = m * 2 + c;
      const direction = m > 0 ? "Rising (positive slope)" : m < 0 ? "Falling (negative slope)" : "Horizontal (zero slope)";
      const hit = m === 2 && c === 1;
      return {
        metrics: [
          { label: "Equation", value: `y = ${m}x ${c >= 0 ? "+" : "−"} ${Math.abs(c)}`, highlight: true },
          { label: "Direction", value: direction },
          { label: "Point at x=2", value: `(2, ${yAt2})` },
        ],
        causeAndEffectSummary: `Slope m = ${m} means y changes by ${m} for every +1 step in x, crossing the y-axis at (0, ${c}).`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? "Awesome! y = 2x + 1 rises 2 units for every 1 unit right and crosses (0, 1)."
          : "Set slope m = 2 and y-intercept c = 1 to match the target line.",
      };
    }

    case "math-probability": {
      const fav = Math.max(1, Math.round(p.favorable));
      const other = Math.max(1, Math.round(p.other));
      const total = fav + other;
      const probPct = Math.round((fav / total) * 1000) / 10;
      const hit = fav === other;
      return {
        metrics: [
          { label: "P(Cyan)", value: `${fav}/${total}`, highlight: true },
          { label: "Probability %", value: `${probPct}%`, highlight: true },
          { label: "P(Not Cyan)", value: `${other}/${total}` },
        ],
        causeAndEffectSummary: `With ${fav} cyan out of ${total} marbles, each random draw has a ${probPct}% chance of picking cyan.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Balanced! ${fav}/${total} simplifies to 1/2 (50% equally likely outcomes).`
          : `Currently ${probPct}%. Match the number of cyan and amber marbles for 50%.`,
      };
    }

    case "physics-motion": {
      const v = p.u + p.a * p.t;
      const s = p.u * p.t + 0.5 * p.a * p.t * p.t;
      const hit = v >= 20;
      return {
        metrics: [
          { label: "Final Velocity (v)", value: `${v.toFixed(1)} m/s`, highlight: true },
          { label: "Displacement (s)", value: `${s.toFixed(1)} m`, highlight: true },
          { label: "Speed Gain (a·t)", value: `+${(p.a * p.t).toFixed(1)} m/s` },
        ],
        causeAndEffectSummary: `Starting at ${p.u} m/s with a = ${p.a} m/s² for ${p.t} s raises speed to ${v.toFixed(1)} m/s over ${s.toFixed(1)} m.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Target met! Velocity reached ${v.toFixed(1)} m/s.`
          : `Final velocity is ${v.toFixed(1)} m/s. Increase u, a, or t to reach at least 20 m/s.`,
      };
    }

    case "physics-force": {
      const fNet = Math.max(0, p.appliedForce - p.friction);
      const acc = fNet / Math.max(1, p.mass);
      const hit = Math.abs(acc - 4) < 0.05;
      return {
        metrics: [
          { label: "Net Force (F_net)", value: `${fNet} N`, highlight: true },
          { label: "Acceleration (a)", value: `${acc.toFixed(1)} m/s²`, highlight: true },
          { label: "State", value: fNet > 0 ? "Accelerating" : "Balanced (At Rest)" },
        ],
        causeAndEffectSummary:
          fNet > 0
            ? `Net force ${fNet} N acting on ${p.mass} kg produces a = ${acc.toFixed(1)} m/s².`
            : "Applied force does not exceed friction, so net force is 0 N and acceleration is 0.",
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Exact! ${fNet} N / ${p.mass} kg = 4.0 m/s².`
          : `Current a = ${acc.toFixed(1)} m/s². Adjust force, friction, or mass so F_net / m = 4.0.`,
      };
    }

    case "physics-electricity": {
      const closed = p.switchClosed >= 1;
      const current = closed ? p.voltage / Math.max(0.5, p.resistance) : 0;
      const power = closed ? p.voltage * current : 0;
      const hit = closed && Math.abs(current - 2) < 0.05;
      return {
        metrics: [
          { label: "Current (I = V/R)", value: `${current.toFixed(2)} A`, highlight: true },
          { label: "Power (P = VI)", value: `${power.toFixed(1)} W` },
          { label: "Circuit Loop", value: closed ? "CLOSED (Flowing)" : "OPEN (0 A)" },
        ],
        causeAndEffectSummary: closed
          ? `At ${p.voltage} V across ${p.resistance} Ω, Ohm's Law drives I = ${current.toFixed(2)} A (increasing V raises I; increasing R lowers I).`
          : "An open switch breaks the conducting loop, stopping current immediately (I = 0 A).",
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Perfect! ${p.voltage} V / ${p.resistance} Ω = 2.00 A flowing through the closed circuit.`
          : closed
            ? `Current is ${current.toFixed(2)} A. Tune V and R so V / R = 2.0 A (e.g., 12 V & 6 Ω).`
            : "Close the circuit switch first so current can flow!",
      };
    }

    case "physics-electrostatics": {
      const k = 8.99; // Scaled for μC × μC / m² -> mN readout (10^-3 N)
      const q1 = p.q1;
      const q2 = p.q2;
      const r = Math.max(1, p.distance);
      const forceMilliN = (k * Math.abs(q1 * q2)) / (r * r);
      const interaction =
        q1 === 0 || q2 === 0
          ? "Zero Force (Neutral Charge)"
          : q1 * q2 < 0
            ? "Attractive (Unlike Charges)"
            : "Repulsive (Like Charges)";
      const hit = r >= 2 && q1 !== 0 && q2 !== 0;
      return {
        metrics: [
          { label: "Force Magnitude", value: `${forceMilliN.toFixed(1)} mN`, highlight: true },
          { label: "Interaction", value: interaction, highlight: true },
          { label: "1 / r² Factor", value: `1 / ${r * r}` },
        ],
        causeAndEffectSummary: `${interaction}: Force scales inversely with r² (at r = ${r} m, factor is 1/${r * r} of the 1 m force).`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Inverse-square verified! At r = ${r} m, force is reduced by ${r * r}× compared to r = 1 m.`
          : "Increase separation r to 2 m or more with nonzero charges to observe the 1/r² drop.",
      };
    }

    case "physics-magnetism": {
      const attracts = p.facingPole === 0;
      const r = Math.max(1, p.distance);
      // Matches the displayed axial magnetic dipole scaling B(r)/B(1 cm) = 1 / r^3
      const relativeAxialDipoleFieldPct =
        Math.round((100 / Math.pow(r, 3)) * 100) / 100;
      const hit = attracts && r <= 2;
      return {
        metrics: [
          {
            label: "Pole Interaction",
            value: attracts ? "Attract (N ↔ S)" : "Repel (N ↔ N)",
            highlight: true,
          },
          {
            label: "Axial Dipole Field B(r)/B(1) (1/r³)",
            value: `${relativeAxialDipoleFieldPct}%`,
            highlight: true,
          },
          { label: "Axial Distance (r)", value: `${r} cm` },
        ],
        causeAndEffectSummary: `${
          attracts
            ? `Unlike poles (N facing S) attract across r = ${r} cm.`
            : `Like poles (N facing N) repel across r = ${r} cm.`
        } Illustrative far-field axial dipole index (assuming r ≫ magnet length): B(r) scales as 1/r³ (${relativeAxialDipoleFieldPct}% of r = 1 cm; actual close-range inter-magnet force depends on magnet geometry, not 1/r³ alone).`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Unlike poles attract cleanly at r = ${r} cm (relative axial dipole index ${relativeAxialDipoleFieldPct}%).`
          : "Set facing pole to South (Attract) and move axial distance r ≤ 2 cm.",
      };
    }

    case "physics-light": {
      const thetaI = p.incidence;
      const medium = Math.round(p.medium);
      const n2 = medium === 0 ? 1 : medium === 1 ? 1.33 : 1.5;
      const sinT = Math.sin((thetaI * Math.PI) / 180) / n2;
      const thetaT = Math.round((Math.asin(Math.min(1, sinT)) * 180) / Math.PI * 10) / 10;
      const hit = medium === 2 && thetaI === 45;
      return {
        metrics: [
          { label: "Reflected Angle (θ_r)", value: `${thetaI}°`, highlight: true },
          { label: medium === 0 ? "Surface" : "Refracted Angle (θ_t)", value: medium === 0 ? "Reflects Only" : `${thetaT}°`, highlight: true },
          { label: "Refractive Index (n₂)", value: n2.toFixed(2) },
        ],
        causeAndEffectSummary:
          medium === 0
            ? `On a plane mirror, angle of reflection always equals angle of incidence (${thetaI}° = ${thetaI}°).`
            : `Entering optically denser medium (n = ${n2.toFixed(2)}) slows light and bends the ray toward the normal from ${thetaI}° to ${thetaT}°.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Verified! In glass (n=1.50), a 45° incident ray bends toward the normal to ${thetaT}°.`
          : "Select Glass (n=1.50) and set θ_i = 45° to compare incident vs refracted angles.",
      };
    }

    case "physics-waves": {
      const waveSpeed = 12; // 12 m/s reference medium
      const lambda = waveSpeed / Math.max(1, p.frequency);
      const hit = p.frequency >= 4;
      return {
        metrics: [
          { label: "Wavelength (λ = v/f)", value: `${lambda.toFixed(1)} m`, highlight: true },
          { label: "Frequency (f)", value: `${p.frequency} Hz` },
          { label: "Amplitude (A)", value: `${p.amplitude} cm` },
        ],
        causeAndEffectSummary: `At fixed medium speed (${waveSpeed} m/s), raising frequency to ${p.frequency} Hz compresses wavelength to ${lambda.toFixed(1)} m.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Great! Higher frequency (${p.frequency} Hz) produces shorter wavelength (${lambda.toFixed(1)} m).`
          : "Increase frequency to 4 Hz or higher to see wavelength shrink inversely.",
      };
    }

    case "chemistry-atomic": {
      const el = getElementInfo(p.atomicNumber);
      const hit = el.z === 6 || el.z === 8;
      return {
        metrics: [
          { label: "Element", value: `${el.name} (${el.symbol})`, highlight: true },
          { label: "First-18 Shells (K,L,M)", value: el.shells.join(", "), highlight: true },
          { label: "2n² Max Capacity", value: "K=2, L=8, M=18" },
          { label: "Valence e⁻ / Valency", value: `${el.valence} / ${el.valency}` },
        ],
        causeAndEffectSummary: `${el.name} (Z=${el.z}) follows the simplified first-18 shell filling [${el.shells.join(", ")}] (giving valency ${el.valency}). Note: under 2n², shell M can hold up to 18 electrons in heavier elements, but for Z=1–18 the outermost shell fills to at most 8 (2, 8, 8).`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Nice! ${el.name} (${el.shells.join(", ")}) has ${el.valence} valence electrons and valency ${el.valency}.`
          : "Slide Z to Carbon (6) or Oxygen (8) to complete the shell exploration.",
      };
    }

    case "chemistry-reactions": {
      const leftH = p.h2 * 2;
      const leftO = p.o2 * 2;
      const rightH = p.h2o * 2;
      const rightO = p.h2o * 1;
      const balanced = leftH === rightH && leftO === rightO;
      return {
        metrics: [
          { label: "Hydrogen (L vs R)", value: `${leftH} vs ${rightH}`, highlight: leftH === rightH },
          { label: "Oxygen (L vs R)", value: `${leftO} vs ${rightO}`, highlight: leftO === rightO },
          { label: "Equation", value: `${p.h2}H₂ + ${p.o2}O₂ → ${p.h2o}H₂O`, highlight: balanced },
        ],
        causeAndEffectSummary: balanced
          ? `Mass conserved! Both sides contain ${leftH} H atoms and ${leftO} O atoms.`
          : `Unbalanced: Left has ${leftH} H, ${leftO} O while Right has ${rightH} H, ${rightO} O.`,
        challengeSatisfied: balanced,
        challengeFeedback: balanced
          ? `Balanced cleanly: ${p.h2} H₂ + ${p.o2} O₂ → ${p.h2o} H₂O!`
          : "Keep adjusting coefficients until both H and O atom counts match on left and right.",
      };
    }

    case "chemistry-molecules": {
      const idx = Math.max(0, Math.min(3, Math.round(p.moleculeIdx)));
      const specs = [
        { formula: "H₂O", bond: "Polar Covalent (2 single bonds)", shape: "Bent (~104.5°)" },
        { formula: "CO₂", bond: "Covalent (2 double bonds)", shape: "Linear (180°)" },
        { formula: "CH₄", bond: "Covalent (4 single C–H bonds)", shape: "Tetrahedral (109.5°)" },
        { formula: "NaCl", bond: "Ionic (Na⁺ & Cl⁻ transfer)", shape: "Cubic Crystal Lattice" },
      ];
      const mol = specs[idx];
      const hit = idx === 2;
      return {
        metrics: [
          { label: "Molecule", value: mol.formula, highlight: true },
          { label: "Bond Type", value: mol.bond },
          { label: "Geometry", value: mol.shape },
        ],
        causeAndEffectSummary: `${mol.formula} forms ${mol.bond} with ${mol.shape} geometry.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? "Correct! Carbon shares 4 valence electrons with 4 H atoms to form tetrahedral CH₄."
          : "Select CH₄ (Methane) to inspect Carbon's tetravalent single bonds.",
      };
    }

    case "chemistry-periodic": {
      const el = getElementInfo(p.atomicNumber);
      const hit = el.group === 18;
      const groupNote = el.isGroup18DupletException
        ? "Helium (Z=2) is the Group 18 exception: it has 2 valence electrons filling its K-shell (duplet), while Neon (2, 8) and Argon (2, 8, 8) have 8 valence electrons (octet) — all share noble-gas chemical inertness and valency 0."
        : el.group === 18
          ? `${el.name} (${el.shells.join(", ")}) has 8 outer electrons (octet) in Group 18 (unlike Helium's 2-electron K-shell exception), giving valency 0.`
          : `Period ${el.period} gives ${el.shells.length} occupied shell(s); Group ${el.group} elements share similar valence trends and chemical properties (${el.valence} valence e⁻, ${el.metalType}).`;
      return {
        metrics: [
          { label: "Element", value: `${el.symbol} (${el.name})`, highlight: true },
          { label: "Group / Period", value: `G${el.group} • P${el.period}`, highlight: true },
          { label: "Valence e⁻ / Valency", value: `${el.valence} / ${el.valency}` },
          { label: "Classification", value: el.metalType },
        ],
        causeAndEffectSummary: groupNote,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? el.isGroup18DupletException
            ? "Found Helium (He, Group 18 exception with full 2-electron K-shell and valency 0)!"
            : `Found Noble Gas ${el.name} (${el.symbol}) — full 8-electron outer octet gives valency 0!`
          : "Slide to Helium (2), Neon (10), or Argon (18) in Group 18 to see a stable Noble Gas.",
      };
    }

    case "biology-cell": {
      const isPlant = p.cellType === 0;
      const oIdx = Math.max(0, Math.min(4, Math.round(p.organelleIdx)));
      const info = isPlant
        ? [
            { name: "Nucleus", role: "Controls cell activities & stores DNA" },
            { name: "Mitochondria", role: "Releases ATP energy via respiration" },
            { name: "Cell Membrane", role: "Selectively permeable outer boundary" },
            { name: "Chloroplast", role: "Contains chlorophyll for photosynthesis" },
            { name: "Cell Wall", role: "Rigid cellulose wall giving shape & support" },
          ][oIdx]
        : [
            { name: "Nucleus", role: "Controls cell activities & stores DNA" },
            { name: "Mitochondria", role: "Releases ATP energy via respiration" },
            { name: "Cell Membrane", role: "Flexible selectively permeable boundary" },
            { name: "Ribosome", role: "Synthesizes cellular proteins" },
            { name: "Lysosome", role: "Breaks down worn-out cell waste" },
          ][oIdx];
      const hit = isPlant && oIdx === 3;
      return {
        metrics: [
          { label: "Cell Type", value: isPlant ? "Plant Cell" : "Animal Cell", highlight: true },
          { label: "Selected Organelle", value: info.name, highlight: true },
          { label: "Function", value: info.role },
        ],
        causeAndEffectSummary: `${info.name}: ${info.role}.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? "Spot on! Chloroplasts make Plant Cells autotrophic via photosynthesis."
          : "Select Plant Cell and inspect Chloroplast to see what Animal Cells lack.",
      };
    }

    case "biology-human-body": {
      const bpm = Math.max(60, Math.min(160, Math.round(p.bpm)));
      const strokeMl = 70;
      const outputLMin = ((bpm * strokeMl) / 1000).toFixed(1);
      const state = bpm <= 85 ? "Resting" : bpm <= 120 ? "Brisk Walk" : "Active Running";
      const hit = bpm >= 120;
      return {
        metrics: [
          { label: "Heart Rate", value: `${bpm} BPM`, highlight: true },
          { label: "Cardiac Output", value: `${outputLMin} L/min`, highlight: true },
          { label: "Activity", value: state },
        ],
        causeAndEffectSummary: `Illustrative physiological model (assuming ~70 mL stroke volume): at ${bpm} BPM (${state}), the 4-chamber heart pumps ~${outputLMin} L/min of oxygenated blood to muscles.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Elevated oxygen supply! Pumping ${outputLMin} L/min meets active muscle demand.`
          : "Raise heart rate to 120+ BPM to observe exercise cardiac output.",
      };
    }

    case "biology-photosynthesis": {
      const rate = Math.min(p.sunlight, p.co2, p.water);
      const limiting =
        p.sunlight <= p.co2 && p.sunlight <= p.water
          ? "Sunlight"
          : p.co2 <= p.water
            ? "CO₂"
            : "Water";
      const hit = p.sunlight >= 70 && p.co2 >= 70 && p.water >= 70;
      return {
        metrics: [
          { label: "Photosynthesis Rate", value: `${rate}%`, highlight: true },
          { label: "O₂ Output", value: rate >= 70 ? "High" : rate >= 35 ? "Moderate" : "Low" },
          { label: "Limiting Factor", value: limiting },
        ],
        causeAndEffectSummary: `Illustrative limiting-factor model: relative rate is capped at ${rate}% by ${limiting} — photosynthesis needs Sunlight, CO₂, and Water together.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? `Optimal photosynthesis (${rate}%) with strong glucose synthesis and O₂ release!`
          : `Currently limited by ${limiting} (${rate}%). Raise all three inputs to ≥ 70%.`,
      };
    }

    case "biology-food-chain": {
      const prod = Math.max(1000, p.producerKj);
      const primary = Math.round(prod * 0.1);
      const secondary = Math.round(prod * 0.01);
      const tertiary = Math.round(prod * 0.001);
      const hit = prod === 10000;
      return {
        metrics: [
          { label: "Producer", value: `${prod.toLocaleString()} kJ`, highlight: true },
          { label: "Primary (10%)", value: `${primary.toLocaleString()} kJ` },
          { label: "Secondary (1%)", value: `${secondary.toLocaleString()} kJ` },
          { label: "Tertiary (0.1%)", value: `${tertiary.toLocaleString()} kJ`, highlight: true },
        ],
        causeAndEffectSummary: `Illustrative 10% energy-transfer model: because ~90% of energy is dissipated mainly as heat at each step, ${prod.toLocaleString()} kJ at producers leaves ~${tertiary.toLocaleString()} kJ at tertiary consumers.`,
        challengeSatisfied: hit,
        challengeFeedback: hit
          ? "Exact 10% Law: 10,000 kJ → 1,000 kJ → 100 kJ → 10 kJ!"
          : "Set Producer Energy to 10,000 kJ to verify the classic NCERT 10% cascade.",
      };
    }
  }
}

/**
 * Resolves the best interactive simulation lab ID for any CBSE/NCERT lesson context.
 */
export function resolveInteractiveSimulationId(input: {
  subjectName?: string;
  chapterName?: string;
  topicName?: string;
  stepTitle?: string;
  boardContent?: string;
  teacherSpeech?: string;
  boardSimulationKind?: SimulationKind;
}): InteractiveSimulationId | null {
  const topicChapter = `${input.chapterName ?? ""} ${input.topicName ?? ""}`.toLowerCase();
  const full = `${input.subjectName ?? ""} ${topicChapter} ${input.stepTitle ?? ""} ${input.boardContent ?? ""} ${input.teacherSpeech ?? ""}`.toLowerCase();

  // High-specificity topic/chapter matches first (prevents cross-domain ambiguity like "1 Coulomb/sec" inside Class 10 Electricity)
  const explicitCircuit =
    /electricity|electric current|ohm|circuit|resistor|voltage|potential difference|ampere|परिपथ|विद्युत धारा/.test(
      topicChapter
    );
  const explicitElectrostatics =
    /electrostatic|electric charges and fields|coulomb|gauss|dipole|electric field|स्थिरवैद्युत/.test(
      topicChapter
    );

  if (explicitCircuit && !explicitElectrostatics) {
    return "physics-electricity";
  }
  if (
    explicitElectrostatics ||
    (!explicitCircuit && /coulomb|electrostatic|electric field|\bq1\b|\bq2\b/.test(full))
  ) {
    return "physics-electrostatics";
  }
  if (/electricity|electric current|ohm|circuit|resistor|voltage|ampere|परिपथ|धारा/.test(full)) {
    return "physics-electricity";
  }
  if (/magnet|magnetic field|compass|electromagnet|चुंबक/.test(full)) {
    return "physics-magnetism";
  }
  if (/reflection|refraction|snell|mirror|lens|optical|incident ray|प्रकाश का परावर्तन|अपवर्तन/.test(full)) {
    return "physics-light";
  }
  if (/wavelength|frequency|amplitude|transverse wave|longitudinal|sound wave|तरंग|आवृत्ति/.test(full)) {
    return "physics-waves";
  }
  if (/newton|laws of motion|friction|net force|f\s*=\s*ma|बल और गति/.test(full)) {
    return "physics-force";
  }
  if (/kinematic|velocity|acceleration|displacement|v\s*=\s*u\s*\+\s*at|वेग|त्वरण/.test(full)) {
    return "physics-motion";
  }

  if (/periodic table|mendeleev|groups and periods|valency trend|आवर्त सारणी/.test(full)) {
    return "chemistry-periodic";
  }
  if (/balance.*equation|chemical reaction|stoichiometr|conservation of mass|रासायनिक अभिक्रिया/.test(full)) {
    return "chemistry-reactions";
  }
  if (/molecule|covalent|ionic bond|methane|water molecule|tetrahedral|रासायनिक बंध/.test(full)) {
    return "chemistry-molecules";
  }
  if (/atomic structure|bohr|electron shell|atomic number|proton|neutron|परमाणु संरचना/.test(full)) {
    return "chemistry-atomic";
  }

  if (/food chain|trophic|10%\s*law|producer.*consumer|ecosystem energy|खाद्य श्रृंखला/.test(full)) {
    return "biology-food-chain";
  }
  if (/photosynthesis|chlorophyll|stomata|प्रकाश संश्लेषण/.test(full)) {
    return "biology-photosynthesis";
  }
  if (/heart|blood|circulation|ventricle|atrium|cardiac|हृदय|परिसंचरण/.test(full)) {
    return "biology-human-body";
  }
  if (/organelle|mitochondri|cell membrane|cell wall|plant cell|animal cell|कोशिका/.test(full)) {
    return "biology-cell";
  }

  // Mathematics priority domains
  if (/fraction|numerator|denominator|equal parts|भिन्न/.test(full)) {
    return "math-fractions";
  }
  if (/lines and angles|acute|obtuse|right angle|straight angle|protractor|supplementary|complementary|कोण/.test(full)) {
    return "math-angles";
  }
  if (/area|perimeter|length.*width|mensuration|परिमाप|क्षेत्रफल/.test(full)) {
    return "math-area-perimeter";
  }
  if (/probability|favourable outcome|dice|marble|chance|प्रायिकता/.test(full)) {
    return "math-probability";
  }
  if (/coordinate|slope|linear graph|x-axis|y-axis|y\s*=\s*mx|ग्राफ|निर्देशांक/.test(full)) {
    return "math-graphs";
  }
  if (/algebra|linear equation|solve for x|variable|lhs.*rhs|बीजगणित|समीकरण/.test(full)) {
    return "math-algebra";
  }
  if (/\bsquare\b|\btriangle\b|\bpolygon\b|\bhexagon\b|\bcircle\b|\bshapes\b|त्रिभुज|वर्ग|आकृति/.test(full)) {
    return "math-geometry";
  }

  // Fallback mapping from existing 18 board simulation kinds
  const kindMap: Partial<Record<SimulationKind, InteractiveSimulationId>> = {
    "fraction-split": "math-fractions",
    "angle-rotate": "math-angles",
    "square-draw": "math-geometry",
    "graph-plot": "math-graphs",
    "circuit-current": "physics-electricity",
    "electrostatics-field": "physics-electrostatics",
    "motion-kinematics": "physics-motion",
    "heart-pump": "biology-human-body",
    "plant-photosynthesis": "biology-photosynthesis",
    "cell-diagram": "biology-cell",
    "chemistry-reaction": "chemistry-reactions",
  };
  if (input.boardSimulationKind && kindMap[input.boardSimulationKind]) {
    return kindMap[input.boardSimulationKind]!;
  }

  return null;
}
