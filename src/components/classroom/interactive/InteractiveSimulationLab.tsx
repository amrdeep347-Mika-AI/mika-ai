"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  Sliders,
  Sparkles,
} from "lucide-react";
import {
  INTERACTIVE_SIMULATION_CATALOG,
  advanceSimulationChallengeTracker,
  createSimulationChallengeTracker,
  evaluateSimulationState,
  getDefaultSimulationParams,
  getElementInfo,
  type InteractiveSimulationId,
  type SimulationChallengeTracker,
} from "@/lib/simulations/simulationCatalog";

export interface InteractiveSimulationLabProps {
  simulationId: InteractiveSimulationId;
  /** Optional parent-controlled params map for continuity across language switch / Ask Mika. */
  externalParamsBySim?: Record<string, Record<string, number>>;
  onParamsChange?: (
    simulationId: InteractiveSimulationId,
    nextParams: Record<string, number>
  ) => void;
  onChallengeComplete?: (simulationId: InteractiveSimulationId, summary: string) => void;
  onInteract?: (detail: string) => void;
}

function SimulationVisualStage({
  id,
  params,
}: {
  id: InteractiveSimulationId;
  params: Record<string, number>;
}) {
  switch (id) {
    case "math-fractions": {
      const den = Math.max(2, Math.min(12, Math.round(params.denominator ?? 4)));
      const num = Math.max(1, Math.min(den, Math.round(params.numerator ?? 3)));
      return (
        <svg
          viewBox="0 0 320 140"
          role="img"
          aria-label={`Fraction visual showing ${num} of ${den} equal parts`}
          className="h-36 w-full"
        >
          {Array.from({ length: den }).map((_, i) => {
            const w = 280 / den;
            const shaded = i < num;
            return (
              <g key={i}>
                <rect
                  x={20 + i * w}
                  y={36}
                  width={Math.max(4, w - 3)}
                  height={56}
                  rx={6}
                  fill={shaded ? "#22d3ee" : "rgba(148,163,184,0.14)"}
                  stroke={shaded ? "#67e8f9" : "rgba(148,163,184,0.35)"}
                  strokeWidth={1.6}
                />
                <text
                  x={20 + i * w + (w - 3) / 2}
                  y={69}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill={shaded ? "#082f49" : "#cbd5e1"}
                >
                  1/{den}
                </text>
              </g>
            );
          })}
          <text x="160" y="118" textAnchor="middle" fontSize="13" fontWeight="800" fill="#67e8f9">
            {num}/{den} = {Math.round((num / den) * 100)}% of 1 Whole
          </text>
        </svg>
      );
    }

    case "math-angles": {
      const deg = Math.max(15, Math.min(180, params.angle ?? 55));
      const rad = (deg * Math.PI) / 180;
      const vx = 150;
      const vy = 114;
      const len = 86;
      const rx = vx + len * Math.cos(rad);
      const ry = vy - len * Math.sin(rad);
      const arcR = 34;
      const ax = vx + arcR * Math.cos(rad);
      const ay = vy - arcR * Math.sin(rad);
      const color = deg === 90 ? "#34d399" : deg < 90 ? "#22d3ee" : "#fbbf24";
      return (
        <svg
          viewBox="0 0 320 140"
          role="img"
          aria-label={`Angle visual measuring ${deg} degrees`}
          className="h-36 w-full"
        >
          {/* Protractor guide arc */}
          <path
            d={`M ${vx - 78} ${vy} A 78 78 0 0 1 ${vx + 78} ${vy}`}
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
          {/* Base ray */}
          <line x1={vx} y1={vy} x2={vx + len} y2={vy} stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
          {/* Rotating ray */}
          <line x1={vx} y1={vy} x2={rx} y2={ry} stroke={color} strokeWidth="3.8" strokeLinecap="round" />
          {deg === 90 ? (
            <path d={`M ${vx + 18} ${vy} L ${vx + 18} ${vy - 18} L ${vx} ${vy - 18}`} fill="none" stroke="#34d399" strokeWidth="2.4" />
          ) : (
            <path
              d={`M ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 0 0 ${ax} ${ay}`}
              fill="none"
              stroke={color}
              strokeWidth="2.4"
            />
          )}
          <circle cx={vx} cy={vy} r="4.5" fill="#f8fafc" />
          <text x={vx + 48} y={vy - 38} fontSize="14" fontWeight="900" fill={color}>
            {deg}°
          </text>
        </svg>
      );
    }

    case "math-geometry": {
      const n = Math.max(3, Math.min(8, Math.round(params.sides ?? 4)));
      const cx = 160;
      const cy = 72;
      const r = 48;
      const pts = Array.from({ length: n }).map((_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      });
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Regular ${n}-sided polygon`} className="h-36 w-full">
          <polygon
            points={pts.join(" ")}
            fill="rgba(34,211,238,0.16)"
            stroke="#22d3ee"
            strokeWidth="3"
          />
          <text x="160" y="76" textAnchor="middle" fontSize="13" fontWeight="800" fill="#e2e8f0">
            n = {n}
          </text>
        </svg>
      );
    }

    case "math-area-perimeter": {
      const L = Math.max(1, Math.min(10, Math.round(params.length ?? 5)));
      const W = Math.max(1, Math.min(8, Math.round(params.width ?? 4)));
      const cell = Math.min(18, Math.floor(200 / L), Math.floor(96 / W));
      const startX = 160 - (L * cell) / 2;
      const startY = 66 - (W * cell) / 2;
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`${L} by ${W} unit grid`} className="h-36 w-full">
          {Array.from({ length: W }).map((_, r) =>
            Array.from({ length: L }).map((__, c) => (
              <rect
                key={`${r}-${c}`}
                x={startX + c * cell}
                y={startY + r * cell}
                width={cell - 1.5}
                height={cell - 1.5}
                rx={2}
                fill="rgba(34,211,238,0.22)"
                stroke="#38bdf8"
                strokeWidth="1"
              />
            ))
          )}
          <rect
            x={startX - 1}
            y={startY - 1}
            width={L * cell + 1}
            height={W * cell + 1}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.4"
          />
          <text x="160" y="130" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fde047">
            Perimeter = {2 * (L + W)} • Area = {L * W} sq units
          </text>
        </svg>
      );
    }

    case "math-algebra": {
      const lhs = 2 * (params.x ?? 3) + (params.b ?? 4);
      const rhs = params.c ?? 14;
      const tilt = Math.max(-18, Math.min(18, (rhs - lhs) * 2.5));
      const balanced = lhs === rhs;
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Algebra balance scale LHS ${lhs} vs RHS ${rhs}`} className="h-36 w-full">
          <polygon points="160,82 146,122 174,122" fill="#334155" stroke="#64748b" strokeWidth="1.5" />
          <g transform={`rotate(${tilt} 160 82)`}>
            <line x1="62" y1="82" x2="258" y2="82" stroke={balanced ? "#34d399" : "#38bdf8"} strokeWidth="4" strokeLinecap="round" />
            <rect x="46" y="48" width="76" height="30" rx="8" fill="rgba(34,211,238,0.18)" stroke="#22d3ee" strokeWidth="1.8" />
            <text x="84" y="67" textAnchor="middle" fontSize="12" fontWeight="800" fill="#e0f2fe">
              2({params.x})+{params.b}={lhs}
            </text>
            <rect x="198" y="48" width="76" height="30" rx="8" fill="rgba(250,204,21,0.18)" stroke="#facc15" strokeWidth="1.8" />
            <text x="236" y="67" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fef08a">
              RHS = {rhs}
            </text>
          </g>
          <text x="160" y="135" textAnchor="middle" fontSize="11" fontWeight="800" fill={balanced ? "#34d399" : "#fbbf24"}>
            {balanced ? "Scale Level — Equation Balanced!" : "Scale Tilted — Keep Adjusting x"}
          </text>
        </svg>
      );
    }

    case "math-graphs": {
      const m = params.m ?? 1;
      const c = params.c ?? 1;
      const mapX = (x: number) => 160 + x * 24;
      const mapY = (y: number) => 70 - y * 11;
      const x1 = -5;
      const x2 = 5;
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Graph of y equals ${m}x plus ${c}`} className="h-36 w-full">
          <line x1="32" y1="70" x2="288" y2="70" stroke="rgba(148,163,184,0.45)" strokeWidth="1.4" />
          <line x1="160" y1="12" x2="160" y2="128" stroke="rgba(148,163,184,0.45)" strokeWidth="1.4" />
          <line
            x1={mapX(x1)}
            y1={mapY(m * x1 + c)}
            x2={mapX(x2)}
            y2={mapY(m * x2 + c)}
            stroke="#22d3ee"
            strokeWidth="3"
          />
          <circle cx={mapX(0)} cy={mapY(c)} r="4.5" fill="#facc15" />
          <circle cx={mapX(2)} cy={mapY(m * 2 + c)} r="4.5" fill="#34d399" />
          <text x="24" y="22" fontSize="11" fontWeight="800" fill="#67e8f9">
            y = {m}x {c >= 0 ? "+" : "−"} {Math.abs(c)}
          </text>
        </svg>
      );
    }

    case "math-probability": {
      const fav = Math.max(1, Math.round(params.favorable ?? 3));
      const other = Math.max(1, Math.round(params.other ?? 5));
      const total = fav + other;
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Probability jar with ${fav} cyan and ${other} amber marbles`} className="h-36 w-full">
          <rect x="64" y="18" width="192" height="96" rx="16" fill="rgba(15,23,42,0.75)" stroke="rgba(148,163,184,0.35)" strokeWidth="2" />
          {Array.from({ length: total }).map((_, idx) => {
            const col = idx % 7;
            const row = Math.floor(idx / 7);
            const isCyan = idx < fav;
            return (
              <circle
                key={idx}
                cx={86 + col * 24}
                cy={42 + row * 26}
                r="8.5"
                fill={isCyan ? "#22d3ee" : "#fbbf24"}
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="1"
              />
            );
          })}
          <text x="160" y="132" textAnchor="middle" fontSize="12" fontWeight="800" fill="#67e8f9">
            P(Cyan) = {fav}/{total} ({Math.round((fav / total) * 100)}%)
          </text>
        </svg>
      );
    }

    case "physics-electricity": {
      const closed = (params.switchClosed ?? 1) >= 1;
      const V = params.voltage ?? 12;
      const R = Math.max(1, params.resistance ?? 6);
      const I = closed ? V / R : 0;
      const glow = Math.min(1, I / 4);
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Ohm's law circuit at ${V} volts, ${R} ohms, ${I.toFixed(2)} amps`} className="h-36 w-full">
          {/* Circuit Wire Loop */}
          <rect x="46" y="28" width="228" height="84" rx="14" fill="none" stroke={closed ? "#22d3ee" : "#475569"} strokeWidth="3" />
          {/* Battery on Left */}
          <rect x="30" y="54" width="32" height="32" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          <text x="46" y="74" textAnchor="middle" fontSize="11" fontWeight="900" fill="#7dd3fc">{V}V</text>
          {/* Resistor on Top */}
          <rect x="130" y="16" width="60" height="24" rx="6" fill="#1e293b" stroke="#fbbf24" strokeWidth="2" />
          <text x="160" y="32" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fde047">{R} Ω</text>
          {/* Bulb on Right */}
          <circle
            cx="274"
            cy="70"
            r="18"
            fill={closed ? `rgba(250, 204, 21, ${(0.25 + glow * 0.7).toFixed(2)})` : "#0f172a"}
            stroke={closed ? "#facc15" : "#64748b"}
            strokeWidth="2.4"
          />
          <text x="274" y="74" textAnchor="middle" fontSize="10" fontWeight="900" fill={closed ? "#0f172a" : "#94a3b8"}>
            {I.toFixed(1)}A
          </text>
          {/* Switch on Bottom */}
          <rect x="132" y="102" width="56" height="20" rx="5" fill="#0f172a" />
          <line
            x1="138"
            y1="112"
            x2={closed ? 182 : 176}
            y2={closed ? 112 : 96}
            stroke={closed ? "#34d399" : "#fb7185"}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <text x="160" y="75" textAnchor="middle" fontSize="12" fontWeight="800" fill={closed ? "#67e8f9" : "#fda4af"}>
            {closed ? `I = ${V}/${R} = ${I.toFixed(2)} A` : "Switch OPEN — 0.00 A"}
          </text>
        </svg>
      );
    }

    case "physics-electrostatics": {
      const q1 = params.q1 ?? 3;
      const q2 = params.q2 ?? -2;
      const r = Math.max(1, params.distance ?? 2);
      const sepPx = 38 + r * 30;
      const x1 = 160 - sepPx / 2;
      const x2 = 160 + sepPx / 2;
      const attract = q1 * q2 < 0;
      const neutral = q1 === 0 || q2 === 0;
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Electrostatic charges q1 ${q1} and q2 ${q2} separated by ${r} meters`} className="h-36 w-full">
          <line x1={x1} y1="98" x2={x2} y2="98" stroke="#64748b" strokeDasharray="4 4" strokeWidth="1.5" />
          <text x="160" y="116" textAnchor="middle" fontSize="11" fontWeight="800" fill="#cbd5e1">
            r = {r} m (F ∝ 1/{r * r})
          </text>
          <circle cx={x1} cy="62" r="20" fill={q1 >= 0 ? "#ef4444" : "#3b82f6"} stroke="#ffffff" strokeWidth="1.6" />
          <text x={x1} y="66" textAnchor="middle" fontSize="11" fontWeight="900" fill="#ffffff">
            {q1 >= 0 ? `+${q1}` : q1}μC
          </text>
          <circle cx={x2} cy="62" r="20" fill={q2 >= 0 ? "#ef4444" : "#3b82f6"} stroke="#ffffff" strokeWidth="1.6" />
          <text x={x2} y="66" textAnchor="middle" fontSize="11" fontWeight="900" fill="#ffffff">
            {q2 >= 0 ? `+${q2}` : q2}μC
          </text>
          {!neutral && (
            <text x="160" y="26" textAnchor="middle" fontSize="12" fontWeight="800" fill={attract ? "#34d399" : "#fbbf24"}>
              {attract ? "→ ← Attractive Force" : "← → Repulsive Force"}
            </text>
          )}
        </svg>
      );
    }

    case "physics-light": {
      const deg = params.incidence ?? 45;
      const medium = Math.round(params.medium ?? 2);
      const n2 = medium === 0 ? 1 : medium === 1 ? 1.33 : 1.5;
      const radI = (deg * Math.PI) / 180;
      const radT = Math.asin(Math.min(1, Math.sin(radI) / n2));
      const cx = 160;
      const cy = 70;
      const len = 58;
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Light ray incident at ${deg} degrees`} className="h-36 w-full">
          {/* Lower medium */}
          <rect x="20" y={cy} width="280" height="62" fill={medium === 0 ? "rgba(148,163,184,0.22)" : "rgba(56,189,248,0.16)"} />
          <line x1="20" y1={cy} x2="300" y2={cy} stroke="#94a3b8" strokeWidth="2" />
          {/* Normal line */}
          <line x1={cx} y1="10" x2={cx} y2="132" stroke="rgba(255,255,255,0.35)" strokeDasharray="4 4" strokeWidth="1.4" />
          {/* Incident Ray */}
          <line x1={cx - len * Math.sin(radI)} y1={cy - len * Math.cos(radI)} x2={cx} y2={cy} stroke="#facc15" strokeWidth="3" />
          {/* Reflected Ray */}
          <line x1={cx} y1={cy} x2={cx + len * Math.sin(radI)} y2={cy - len * Math.cos(radI)} stroke="#34d399" strokeWidth="2.4" strokeDasharray={medium === 0 ? "" : "4 3"} />
          {/* Refracted Ray */}
          {medium > 0 && (
            <line x1={cx} y1={cy} x2={cx + len * Math.sin(radT)} y2={cy + len * Math.cos(radT)} stroke="#22d3ee" strokeWidth="3" />
          )}
          <text x="34" y="26" fontSize="11" fontWeight="800" fill="#fde047">θ_i = {deg}°</text>
          <text x="220" y="122" fontSize="11" fontWeight="800" fill="#67e8f9">
            {medium === 0 ? `θ_r = ${deg}°` : `n₂ = ${n2.toFixed(2)}`}
          </text>
        </svg>
      );
    }

    case "physics-waves": {
      const f = Math.max(1, params.frequency ?? 2);
      const A = Math.max(1, params.amplitude ?? 3);
      const pts: string[] = [];
      for (let x = 20; x <= 300; x += 4) {
        const norm = (x - 20) / 280;
        const y = 70 - Math.sin(norm * f * Math.PI * 2) * (A * 8.5);
        pts.push(`${x},${y.toFixed(1)}`);
      }
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Transverse wave frequency ${f} Hz amplitude ${A} cm`} className="h-36 w-full">
          <line x1="20" y1="70" x2="300" y2="70" stroke="rgba(148,163,184,0.35)" strokeDasharray="4 4" />
          <polyline points={pts.join(" ")} fill="none" stroke="#22d3ee" strokeWidth="3" />
          <text x="160" y="130" textAnchor="middle" fontSize="11" fontWeight="800" fill="#67e8f9">
            f = {f} Hz • λ = {(12 / f).toFixed(1)} m • A = {A} cm
          </text>
        </svg>
      );
    }

    case "chemistry-atomic":
    case "chemistry-periodic": {
      const el = getElementInfo(params.atomicNumber ?? 6);
      const radii = [24, 42, 58];
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Bohr shell model for ${el.name}`} className="h-36 w-full">
          <circle cx="160" cy="70" r="13" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="1.5" />
          <text x="160" y="74" textAnchor="middle" fontSize="11" fontWeight="900" fill="#ffffff">{el.symbol}</text>
          {el.shells.map((count, sIdx) => {
            const r = radii[sIdx] ?? 58;
            return (
              <g key={sIdx}>
                <circle cx="160" cy="70" r={r} fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="1.3" />
                {Array.from({ length: count }).map((__, eIdx) => {
                  const angle = (eIdx * 2 * Math.PI) / count - Math.PI / 2;
                  return (
                    <circle
                      key={eIdx}
                      cx={160 + r * Math.cos(angle)}
                      cy={70 + r * Math.sin(angle)}
                      r="3.5"
                      fill={sIdx === el.shells.length - 1 ? "#facc15" : "#22d3ee"}
                    />
                  );
                })}
              </g>
            );
          })}
          <text x="20" y="24" fontSize="11" fontWeight="800" fill="#e2e8f0">Z={el.z} • {el.name}</text>
          <text x="218" y="24" fontSize="11" fontWeight="800" fill="#fde047">Shells: {el.shells.join(",")}</text>
        </svg>
      );
    }

    case "biology-food-chain": {
      const prod = Math.max(1000, params.producerKj ?? 10000);
      const levels = [
        { label: "Tertiary", val: Math.round(prod * 0.001), w: 72, color: "#fb7185" },
        { label: "Secondary", val: Math.round(prod * 0.01), w: 120, color: "#fbbf24" },
        { label: "Primary", val: Math.round(prod * 0.1), w: 176, color: "#38bdf8" },
        { label: "Producers", val: prod, w: 236, color: "#34d399" },
      ];
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label="10 percent ecological energy pyramid" className="h-36 w-full">
          {levels.map((lv, idx) => (
            <g key={lv.label}>
              <rect
                x={160 - lv.w / 2}
                y={12 + idx * 30}
                width={lv.w}
                height={24}
                rx={6}
                fill={`${lv.color}28`}
                stroke={lv.color}
                strokeWidth="1.5"
              />
              <text x="160" y={28 + idx * 30} textAnchor="middle" fontSize="11" fontWeight="800" fill="#f8fafc">
                {lv.label}: {lv.val.toLocaleString()} kJ
              </text>
            </g>
          ))}
        </svg>
      );
    }

    default: {
      // Unified dynamic bar/vector readout visual for Motion, Force, Magnetism, Reactions, Molecules, Cell, Heart, Photosynthesis
      const entries = Object.entries(params).slice(0, 3);
      return (
        <svg viewBox="0 0 320 140" role="img" aria-label={`Interactive simulation visual for ${id}`} className="h-36 w-full">
          {entries.map(([key, val], idx) => {
            const barW = Math.max(18, Math.min(200, Math.abs(val) * 2.2));
            const y = 26 + idx * 36;
            return (
              <g key={key}>
                <text x="18" y={y + 15} fontSize="11" fontWeight="700" fill="#cbd5e1">
                  {key}
                </text>
                <rect x="100" y={y + 2} width="196" height="18" rx="9" fill="rgba(148,163,184,0.14)" />
                <rect x="100" y={y + 2} width={Math.min(196, barW)} height="18" rx="9" fill={idx === 0 ? "#22d3ee" : idx === 1 ? "#34d399" : "#facc15"} />
                <text x="290" y={y + 15} textAnchor="end" fontSize="10" fontWeight="900" fill="#ffffff">
                  {val}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }
  }
}

/**
 * Reusable, accessible, mobile-friendly Interactive Simulation Framework
 * covering 22 NCERT Mathematics, Physics, Chemistry, and Biology labs.
 */
export function InteractiveSimulationLab({
  simulationId,
  externalParamsBySim,
  onParamsChange,
  onChallengeComplete,
  onInteract,
}: InteractiveSimulationLabProps) {
  const spec = INTERACTIVE_SIMULATION_CATALOG[simulationId];
  const [localParamsBySim, setLocalParamsBySim] = useState<
    Record<string, Record<string, number>>
  >({});
  const [trackerBySim, setTrackerBySim] = useState<
    Record<string, SimulationChallengeTracker>
  >({});

  const params = useMemo(
    () => ({
      ...getDefaultSimulationParams(simulationId),
      ...(externalParamsBySim?.[simulationId] ?? localParamsBySim[simulationId] ?? {}),
    }),
    [simulationId, externalParamsBySim, localParamsBySim]
  );

  const evaluation = useMemo(
    () => evaluateSimulationState(simulationId, params),
    [simulationId, params]
  );

  const tracker = useMemo(() => {
    const existing = trackerBySim[simulationId];
    if (existing) return existing;
    const initialEval = evaluateSimulationState(
      simulationId,
      {
        ...getDefaultSimulationParams(simulationId),
        ...(externalParamsBySim?.[simulationId] ?? {}),
      }
    );
    return createSimulationChallengeTracker(initialEval.challengeSatisfied);
  }, [simulationId, trackerBySim, externalParamsBySim]);

  function updateParam(key: string, value: number) {
    const nextParams = { ...params, [key]: value };
    setLocalParamsBySim((prev) => ({
      ...prev,
      [simulationId]: nextParams,
    }));
    onParamsChange?.(simulationId, nextParams);
    onInteract?.(`${spec.title}: adjusted ${key} to ${value}`);

    const nextEval = evaluateSimulationState(simulationId, nextParams);
    const { next: nextTracker, newlyCompleted } = advanceSimulationChallengeTracker(
      tracker,
      nextEval.challengeSatisfied,
      true
    );
    setTrackerBySim((prev) => ({
      ...prev,
      [simulationId]: nextTracker,
    }));

    if (newlyCompleted) {
      onChallengeComplete?.(simulationId, nextEval.challengeFeedback);
    }
  }

  function handleReset() {
    const defaults = getDefaultSimulationParams(simulationId);
    setLocalParamsBySim((prev) => ({
      ...prev,
      [simulationId]: defaults,
    }));
    onParamsChange?.(simulationId, defaults);
    const resetEval = evaluateSimulationState(simulationId, defaults);
    setTrackerBySim((prev) => ({
      ...prev,
      [simulationId]: createSimulationChallengeTracker(resetEval.challengeSatisfied),
    }));
  }

  const showEarnedCompletion = tracker.completedByUserTransition && evaluation.challengeSatisfied;
  const showPreSatisfiedNote =
    !tracker.completedByUserTransition &&
    evaluation.challengeSatisfied &&
    !tracker.hasUserInteracted;

  return (
    <section
      data-testid="interactive-simulation-lab"
      data-simulation-id={simulationId}
      aria-label={spec.title}
      className="rounded-2xl border border-cyan-300/25 bg-gradient-to-br from-[#071832]/90 via-[#08152b]/95 to-[#0b1f3a]/90 p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-cyan-300">
            <FlaskConical size={12} />
            Interactive Simulation Lab • {spec.ncertTopicTag}
          </p>
          <h4 className="mt-0.5 text-sm font-black text-white">{spec.title}</h4>
          <p className="mt-0.5 text-[11px] text-slate-300">{spec.instructions}</p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          aria-label={`Reset ${spec.title} controls`}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:border-cyan-300/35 hover:text-white"
        >
          <RotateCcw size={11} />
          Reset
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Live Cause-and-Effect Visual + Formula Readout */}
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-950/75 p-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="rounded-md border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
              {spec.formulaLabel}
            </span>
          </div>

          <SimulationVisualStage id={simulationId} params={params} />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {evaluation.metrics.map((m) => (
              <div
                key={m.label}
                className={`rounded-lg border px-2.5 py-1.5 ${
                  m.highlight
                    ? "border-cyan-300/35 bg-cyan-400/10"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  {m.label}
                </p>
                <p
                  className={`mt-0.5 text-xs font-black ${
                    m.highlight ? "text-cyan-100" : "text-white"
                  }`}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          <p className="text-[11px] leading-relaxed text-slate-200">
            {evaluation.causeAndEffectSummary}
          </p>
        </div>

        {/* Accessible Student Controls & Challenge Feedback */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3 lg:col-span-5">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-300">
              <Sliders size={11} className="text-cyan-300" />
              Experiment Controls
            </p>

            {spec.controls.map((ctrl) => {
              const val = params[ctrl.key] ?? ctrl.defaultValue;
              const displayValue =
                ctrl.valueLabels?.[val] ?? `${val}${ctrl.unit ? ` ${ctrl.unit}` : ""}`;
              const inputId = `sim-${simulationId}-${ctrl.key}`;
              return (
                <div key={ctrl.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label htmlFor={inputId} className="font-bold text-slate-200">
                      {ctrl.label}
                    </label>
                    <span className="rounded bg-cyan-400/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-cyan-200">
                      {displayValue}
                    </span>
                  </div>

                  {ctrl.valueLabels && ctrl.max - ctrl.min <= 4 ? (
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={ctrl.label}>
                      {Array.from({ length: ctrl.max - ctrl.min + 1 }).map((_, idx) => {
                        const optionVal = ctrl.min + idx;
                        const active = val === optionVal;
                        return (
                          <button
                            key={optionVal}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateParam(ctrl.key, optionVal)}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                              active
                                ? "border-cyan-300 bg-cyan-400 text-slate-950"
                                : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/35"
                            }`}
                          >
                            {ctrl.valueLabels?.[optionVal] ?? optionVal}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      id={inputId}
                      data-testid={`sim-control-${ctrl.key}`}
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={val}
                      onChange={(e) => updateParam(ctrl.key, Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-cyan-400"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div
            data-testid="sim-challenge-card"
            data-challenge-completed={String(showEarnedCompletion)}
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-2.5 text-[11px] ${
              showEarnedCompletion
                ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-100"
                : showPreSatisfiedNote
                  ? "border-cyan-300/30 bg-cyan-400/10 text-cyan-100"
                  : "border-amber-300/25 bg-amber-400/10 text-amber-100"
            }`}
          >
            <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider">
              {showEarnedCompletion ? (
                <>
                  <CheckCircle2 size={12} className="text-emerald-300" />
                  Lab Challenge Completed!
                </>
              ) : showPreSatisfiedNote ? (
                <>
                  <Sparkles size={12} className="text-cyan-300" />
                  Target State Active (Adjust controls to test)
                </>
              ) : (
                <>
                  <Sparkles size={12} className="text-amber-300" />
                  Try This Experiment
                </>
              )}
            </p>
            <p className="mt-1 font-semibold">{spec.challengePrompt}</p>
            <p className="mt-1 opacity-90">{evaluation.challengeFeedback}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
