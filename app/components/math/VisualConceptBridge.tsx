"use client";

import { useState } from "react";
import { RotateCcw, Shapes } from "lucide-react";
import { useLanguage } from "../../locale";

export type ConceptBridgeProps = {
  misconceptionId?: string;
  skill?: number;
  topic?: string;
};

type BridgeFamily = "area" | "balance" | "fraction" | "numberline";

export function detectBridgeFamily({
  misconceptionId = "",
  skill,
  topic = "",
}: ConceptBridgeProps): BridgeFamily | null {
  const id = misconceptionId.toUpperCase();
  const t = topic.toLowerCase();
  if (
    id.includes("DIST") ||
    id.includes("SIGN") ||
    id.includes("EXP_DIST") ||
    skill === 0 ||
    skill === 14 ||
    /distribut|factor|expand|área|area/.test(t)
  ) {
    return "area";
  }
  if (
    id.includes("EQ") ||
    id.includes("INV") ||
    skill === 4 ||
    /balance|both sides|inverse|equation|ecuación|balanza|aisl|isolat/.test(t)
  ) {
    return "balance";
  }
  if (
    id.includes("FRAC") ||
    skill === 1 ||
    /frac|denominat|fracci/.test(t)
  ) {
    return "fraction";
  }
  if (
    id.includes("NEG") ||
    id.includes("INEQ") ||
    skill === 2 ||
    /negative|number line|inequal|flip|negativ|desiguald|recta/.test(t)
  ) {
    return "numberline";
  }
  return null;
}

export function VisualConceptBridge(props: ConceptBridgeProps) {
  const { l } = useLanguage();
  const family = detectBridgeFamily(props);
  if (!family) return null;

  return (
    <aside
      className="concept-bridge"
      aria-label={l("Visual concept bridge", "Puente visual del concepto")}
    >
      <div className="concept-bridge-head">
        <Shapes aria-hidden="true" />
        <strong>
          {family === "area"
            ? l("Visual Bridge · Area Model", "Puente visual · Modelo de área")
            : family === "balance"
              ? l("Visual Bridge · Balance Scale", "Puente visual · Balanza")
              : family === "fraction"
                ? l("Visual Bridge · Fraction Bars", "Puente visual · Barras de fracciones")
                : l("Visual Bridge · Number Line", "Puente visual · Recta numérica")}
        </strong>
      </div>
      {family === "area" && <AreaModelSvg />}
      {family === "balance" && <BalanceScaleSvg />}
      {family === "fraction" && <FractionBarSvg />}
      {family === "numberline" && <NumberLineSvg />}
    </aside>
  );
}

function AreaModelSvg() {
  const { l } = useLanguage();
  const [checkedRight, setCheckedRight] = useState(false);

  return (
    <div className="concept-bridge-body">
      <p>
        {l(
          "An outside factor multiplies every part inside the parentheses. Tap the amber box to see what still needs to be multiplied.",
          "El factor externo multiplica cada término dentro del paréntesis. Toca la casilla ámbar para ver qué falta multiplicar.",
        )}
      </p>
      <svg
        viewBox="0 0 360 150"
        className="concept-bridge-svg"
        role="img"
        aria-label={l(
          "Area model rectangle split into term x and term negative 4 with outside factor 3",
          "Rectángulo de modelo de área dividido en x y menos 4 con factor externo 3",
        )}
      >
        <text x="26" y="88" fontSize="18" fontWeight="700" fill="#1b3a2f" textAnchor="middle">
          3
        </text>
        <text x="128" y="34" fontSize="16" fontWeight="700" fill="#1b3a2f" textAnchor="middle">
          x
        </text>
        <text x="272" y="34" fontSize="16" fontWeight="700" fill="#9a4e00" textAnchor="middle">
          −4
        </text>

        <rect
          x="52"
          y="46"
          width="150"
          height="78"
          rx="8"
          fill="#eaf5ef"
          stroke="#1f5f46"
          strokeWidth="2.5"
        />
        <text x="127" y="91" fontSize="19" fontWeight="700" fill="#13412f" textAnchor="middle">
          3 · x
        </text>

        <g
          role="button"
          tabIndex={0}
          onClick={() => setCheckedRight((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setCheckedRight((v) => !v);
            }
          }}
          style={{ cursor: "pointer" }}
        >
          <rect
            x="208"
            y="46"
            width="132"
            height="78"
            rx="8"
            fill={checkedRight ? "#eaf5ef" : "#fff3dc"}
            stroke={checkedRight ? "#1f5f46" : "#c77700"}
            strokeWidth="2.5"
            strokeDasharray={checkedRight ? undefined : "6 4"}
          />
          <text
            x="274"
            y="84"
            fontSize="18"
            fontWeight="700"
            fill={checkedRight ? "#13412f" : "#9a4e00"}
            textAnchor="middle"
          >
            3 · (−4) = ?
          </text>
          <text
            x="274"
            y="108"
            fontSize="11.5"
            fontWeight="600"
            fill={checkedRight ? "#1f5f46" : "#9a4e00"}
            textAnchor="middle"
          >
            {checkedRight
              ? l("Both terms included ✓", "Ambos términos incluidos ✓")
              : l("Missed term — tap", "Falta multiplicar — toca")}
          </text>
        </g>

        <text x="180" y="142" fontSize="11.5" fill="#4f5f57" textAnchor="middle">
          {l("Example model: 3(x − 4) → compute the ? yourself", "Modelo de ejemplo: 3(x − 4) → calcula el ? tú mismo")}
        </text>
      </svg>
    </div>
  );
}

function BalanceScaleSvg() {
  const { l } = useLanguage();
  const [balanced, setBalanced] = useState(false);

  return (
    <div className="concept-bridge-body">
      <p>
        {l(
          "An equation stays equal only when the same change happens on both sides. Toggle to compare tilted vs. balanced.",
          "Una ecuación se mantiene igual solo si haces el mismo cambio en ambos lados. Alterna para comparar desequilibrada vs. equilibrada.",
        )}
      </p>
      <svg
        viewBox="0 0 360 155"
        className="concept-bridge-svg"
        role="img"
        aria-label={
          balanced
            ? l("Balanced equation scale", "Balanza de ecuación equilibrada")
            : l("Tilted equation scale showing unequal operations", "Balanza inclinada por aplicar la operación en un solo lado")
        }
      >
        <polygon points="180,92 158,136 202,136" fill="#2c4a3e" />
        <rect x="132" y="136" width="96" height="8" rx="4" fill="#1b3a2f" />

        <g
          transform={balanced ? "rotate(0 180 92)" : "rotate(-9 180 92)"}
          style={{ transition: "transform 300ms ease" }}
        >
          <line x1="68" y1="92" x2="292" y2="92" stroke="#1b3a2f" strokeWidth="5" strokeLinecap="round" />
          <rect x="24" y="48" width="112" height="36" rx="8" fill="#eaf5ef" stroke="#1f5f46" strokeWidth="2.5" />
          <text x="80" y="71" fontSize="12.5" fontWeight="700" fill="#13412f" textAnchor="middle">
            {l("Left − c", "Izq − c")}
          </text>

          <rect
            x="224"
            y="48"
            width="112"
            height="36"
            rx="8"
            fill={balanced ? "#eaf5ef" : "#fff3dc"}
            stroke={balanced ? "#1f5f46" : "#c77700"}
            strokeWidth="2.5"
          />
          <text
            x="280"
            y="71"
            fontSize="12.5"
            fontWeight="700"
            fill={balanced ? "#13412f" : "#9a4e00"}
            textAnchor="middle"
          >
            {balanced
              ? l("Right − c = ?", "Der − c = ?")
              : l("Right (no − c)", "Der (sin − c)")}
          </text>
        </g>
      </svg>
      <button type="button" className="concept-bridge-btn" onClick={() => setBalanced((v) => !v)}>
        <RotateCcw aria-hidden="true" />
        {balanced
          ? l("Show one-sided error", "Mostrar error de un solo lado")
          : l("Apply same move to both sides", "Aplicar el mismo paso a ambos lados")}
      </button>
    </div>
  );
}

function FractionBarSvg() {
  const { l } = useLanguage();
  const [aligned, setAligned] = useState(false);

  return (
    <div className="concept-bridge-body">
      <p>
        {l(
          "You cannot add denominators directly because piece sizes don’t match. Align the strips to see why a common denominator is needed.",
          "No puedes sumar denominadores directamente porque las partes no miden lo mismo. Alinea las barras para ver por qué hace falta un denominador común.",
        )}
      </p>
      <svg
        viewBox="0 0 360 150"
        className="concept-bridge-svg"
        role="img"
        aria-label={l("Fraction strips for 1/2 and 1/3", "Barras de fracciones para 1/2 y 1/3")}
      >
        <text x="12" y="42" fontSize="14" fontWeight="700" fill="#1b3a2f">1/2</text>
        <rect x="48" y="22" width="144" height="32" rx="4" fill="#1f5f46" fillOpacity="0.22" stroke="#1f5f46" strokeWidth="2" />
        <rect x="192" y="22" width="144" height="32" rx="4" fill="#ffffff" stroke="#1f5f46" strokeWidth="2" />
        {aligned &&
          [96, 144, 240, 288].map((x) => (
            <line key={x} x1={x} y1="22" x2={x} y2="54" stroke="#1f5f46" strokeWidth="1.5" strokeDasharray="4 3" />
          ))}

        <text x="12" y="88" fontSize="14" fontWeight="700" fill="#9a4e00">1/3</text>
        <rect x="48" y="68" width="96" height="32" rx="4" fill="#c77700" fillOpacity="0.24" stroke="#c77700" strokeWidth="2" />
        <rect x="144" y="68" width="96" height="32" rx="4" fill="#ffffff" stroke="#c77700" strokeWidth="2" />
        <rect x="240" y="68" width="96" height="32" rx="4" fill="#ffffff" stroke="#c77700" strokeWidth="2" />
        {aligned &&
          [96, 192, 288].map((x) => (
            <line key={x} x1={x} y1="68" x2={x} y2="100" stroke="#c77700" strokeWidth="1.5" strokeDasharray="4 3" />
          ))}

        <text x="192" y="128" fontSize="12.5" fontWeight="600" fill="#3a4c44" textAnchor="middle">
          {aligned
            ? l("Now both bars share ? equal pieces (not 5!)", "Ahora ambas barras tienen ? partes iguales (¡no 5!)")
            : l("Different piece sizes — cannot just add 2 + 3 = 5", "Partes de distinto tamaño — no sumes 2 + 3 = 5")}
        </text>
      </svg>
      <button type="button" className="concept-bridge-btn" onClick={() => setAligned((v) => !v)}>
        <RotateCcw aria-hidden="true" />
        {aligned
          ? l("Hide common grid", "Ocultar cuadrícula común")
          : l("Show equal-sized grid", "Mostrar partes iguales")}
      </button>
    </div>
  );
}

function NumberLineSvg() {
  const { l } = useLanguage();
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="concept-bridge-body">
      <p>
        {l(
          "Subtracting a negative (or multiplying/dividing an inequality by a negative) flips direction across zero.",
          "Restar un negativo (o multiplicar/dividir una desigualdad por un negativo) invierte el sentido respecto al cero.",
        )}
      </p>
      <svg
        viewBox="0 0 360 135"
        className="concept-bridge-svg"
        role="img"
        aria-label={l("Number line showing direction flip across zero", "Recta numérica mostrando el cambio de sentido")}
      >
        <line x1="28" y1="84" x2="332" y2="84" stroke="#1b3a2f" strokeWidth="3" strokeLinecap="round" />
        {[-4, -2, 0, 2, 4].map((val, i) => {
          const x = 44 + i * 68;
          return (
            <g key={val}>
              <line x1={x} y1="77" x2={x} y2="91" stroke="#1b3a2f" strokeWidth="2.5" />
              <text x={x} y="110" fontSize="12.5" fontWeight="700" fill="#1b3a2f" textAnchor="middle">
                {val}
              </text>
            </g>
          );
        })}

        <path
          d={flipped ? "M 180 80 Q 230 28 282 78" : "M 180 80 Q 130 28 78 78"}
          fill="none"
          stroke={flipped ? "#1f5f46" : "#c77700"}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx={flipped ? 282 : 78} cy="84" r="7" fill={flipped ? "#1f5f46" : "#c77700"} />
        <text
          x={flipped ? 236 : 124}
          y="36"
          fontSize="13"
          fontWeight="700"
          fill={flipped ? "#13412f" : "#9a4e00"}
          textAnchor="middle"
        >
          {flipped ? "−(−a) = +a → ?" : "−a ←"}
        </text>
      </svg>
      <button type="button" className="concept-bridge-btn" onClick={() => setFlipped((v) => !v)}>
        <RotateCcw aria-hidden="true" />
        {flipped
          ? l("Back to negative direction", "Volver al lado negativo")
          : l("Flip direction across zero", "Invertir sentido respecto al 0")}
      </button>
    </div>
  );
}
