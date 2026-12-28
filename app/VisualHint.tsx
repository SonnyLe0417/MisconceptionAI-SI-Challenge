"use client";

import { useId, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Minus, Plus, RotateCcw, Shapes } from "lucide-react";
import { useLanguage } from "./locale";
import { Prompt } from "./ModelPrompt";
import { topicModels } from "./TopicModels";
import "./visual-hint.css";

// All models are separate concept examples. They never take the student's
// expression as input or generate a replacement line.
const models = new Map<number, {name:string[]; Board:()=>React.ReactNode}>([
  ...topicModels,
  [0, { name: ["Area model", "Modelo de área"], Board: AreaModel }],
  [1, { name: ["Fraction strips", "Tiras de fracciones"], Board: FractionStrips }],
  [2, { name: ["Number line", "Recta numérica"], Board: NumberLine }],
  [3, { name: ["Operation order", "Orden de las operaciones"], Board: OperationOrder }],
  [4, { name: ["Balance scale", "Balanza"], Board: BalanceScale }],
  [5, { name: ["Like terms", "Términos semejantes"], Board: LikeTerms }],
  [8, { name: ["Place value", "Valor posicional"], Board: PlaceValue }],
]);

export function VisualHint({ skill, expanded = false }: { skill: number; expanded?: boolean }) {
  const { es, l } = useLanguage();
  const model = models.get(skill);
  const [open, setOpen] = useState(expanded);
  const [version, reset] = useState(0);
  const id = useId();
  if (!model) return null;
  const { Board, name } = model;
  return <div className="visual-hint">
    <button className="visual-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <Shapes aria-hidden="true" />
      <span>{l("Visual hint", "Pista visual")} · {name[es ? 1 : 0]}</span>
      <ChevronDown aria-hidden="true" />
    </button>
    <div id={id} hidden={!open} className="visual-body">
      <Board key={skill + "-" + version} />
      <button className="visual-reset" type="button" onClick={() => reset(v => v + 1)}>
        <RotateCcw aria-hidden="true" />{l("Reset model", "Reiniciar modelo")}
      </button>
    </div>
  </div>;
}

function AreaModel() {
  const { l } = useLanguage();
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  return <Prompt changed={left || right} matched={left && right}
    retry={l("One part is shaded. Does the height change at the dividing line?", "Pintaste una parte. ¿Cambia la altura en la línea de división?")}
    reflection={l("Both parts share the height. Which terms in your own line share a factor?", "Las dos partes comparten la altura. ¿Qué términos de tu paso comparten un factor?")}>
    <p>{l("For a(b + c), shade every section that has height a.", "Para a(b + c), marca cada sección que tenga altura a.")}</p>
    <div className="area-grid">
      <i className="area-height" aria-hidden="true">a</i>
      <i aria-hidden="true">b</i><i aria-hidden="true">c</i>
      <button type="button" aria-label={l("Section b", "Sección b")} aria-pressed={left} onClick={() => setLeft(!left)}>
        {left ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
      </button>
      <button type="button" aria-label={l("Section c", "Sección c")} aria-pressed={right} onClick={() => setRight(!right)}>
        {right ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
      </button>
    </div>
  </Prompt>;
}

function FractionStrips() {
  const { l } = useLanguage();
  const [top, splitTop] = useState(1);
  const [bottom, splitBottom] = useState(1);
  const sameSize = top * 3 === bottom * 4;
  function strip(parts: number, pieces: number, split: (n: number) => void, label: string) {
    const count = parts * pieces;
    return <div className="piece-row" role="group" aria-label={label}>
      <div className="piece-strip" role="img" aria-label={l(
        `${pieces} shaded out of ${count} equal pieces`,
        `${pieces} de ${count} partes iguales sombreadas`,
      )}>
        {Array.from({ length: count }, (_, i) =>
          <span key={i} data-seam={i % pieces === 0} data-shaded={i < pieces} />)}
      </div>
      <div className="piece-adjust">
        <span>1/{parts}</span>
        <button type="button" aria-label={l("Fewer divisions", "Menos divisiones")} disabled={pieces === 1} onClick={() => split(pieces - 1)}><Minus /></button>
        <span aria-live="polite">{l(`${count} pieces`, `${count} partes`)}</span>
        <button type="button" aria-label={l("More divisions", "Más divisiones")} disabled={pieces >= 5} onClick={() => split(pieces + 1)}><Plus /></button>
      </div>
    </div>;
  }
  return <Prompt changed={top !== 1 || bottom !== 1} matched={sameSize}
    retry={l("Compare the spaces between the cuts. Which strip still has wider pieces?", "Compara los espacios entre los cortes. ¿Qué tira aún tiene partes más anchas?")}
    reflection={l("The cuts line up and the shaded amounts stayed the same. How could you do that with your fractions?", "Los cortes coinciden y la parte sombreada no cambió. ¿Cómo lo harías con tus fracciones?")}>
    <p>{l("Split these two strips until the pieces are the same width.", "Divide las dos tiras hasta que las partes tengan el mismo ancho.")}</p>
    {strip(3, top, splitTop, l("Thirds", "Tercios"))}
    {strip(4, bottom, splitBottom, l("Fourths", "Cuartos"))}
  </Prompt>;
}

function NumberLine() {
  const { l } = useLanguage();
  const [direction, setDirection] = useState(0);
  const tip = 164 + direction * 100;
  return <Prompt changed={direction !== 0} matched={direction === 1}
    retry={l("That repeats a negative move. How would you undo it?", "Eso repite un movimiento negativo. ¿Cómo lo desharías?")}
    reflection={l("You reversed the direction. Which pair of signs in your step tells you to reverse?", "Invertiste el sentido. ¿Qué par de signos de tu paso indica ese cambio?")}>
    <p>{l("A negative move points left. From the dot, show the direction that undoes it.", "Un movimiento negativo va a la izquierda. Desde el punto, muestra la dirección que lo deshace.")}</p>
    <svg viewBox="0 0 328 94" className="move-line" aria-hidden="true">
      <path d="M10 54H318M18 49L10 54L18 59M310 49L318 54L310 59" />
      {Array.from({length: 11}, (_, i) => <path key={i} d={`M${39 + i * 25} 48v12`} />)}
      <path d="M164 34Q115 -6 64 34m2 -12 -2 12 12 1" className="example-arrow" />
      <circle cx="164" cy="54" r="5" fill="currentColor" />
      {direction !== 0 && <path className="chosen-arrow" d={`M164 69H${tip}m${-direction*9} -8  ${direction*9} 8 ${-direction*9} 8`} />}
    </svg>
    <div className="model-choices">
      <button type="button" aria-pressed={direction === -1} onClick={() => setDirection(-1)}><ArrowLeft />{l("Left", "Izquierda")}</button>
      <button type="button" aria-pressed={direction === 1} onClick={() => setDirection(1)}>{l("Right", "Derecha")}<ArrowRight /></button>
    </div>
  </Prompt>;
}

function OperationOrder() {
  const { l } = useLanguage();
  const [chosen, pick] = useState("");
  return <Prompt changed={!!chosen} matched={chosen === "*"}
    retry={l("What would have to be in parentheses for the sum to come first?", "¿Qué tendría que estar entre paréntesis para sumar primero?")}
    reflection={l("You grouped the product. Where is the first group in your own expression?", "Agrupaste el producto. ¿Dónde está el primer grupo de tu expresión?")}>
    <p>{l("Select the operation to do first, before grouping anything.", "Elige la operación que harías primero sin añadir paréntesis.")}</p>
    <div className="operator-model">
      <i data-grouped={chosen === "+"}>a</i>
      <button type="button" aria-label={l("Add", "Sumar")} aria-pressed={chosen === "+"} onClick={() => pick("+")}>+</button>
      <i data-grouped={!!chosen}>b</i>
      <button type="button" aria-label={l("Multiply", "Multiplicar")} aria-pressed={chosen === "*"} onClick={() => pick("*")}>×</button>
      <i data-grouped={chosen === "*"}>c</i>
    </div>
  </Prompt>;
}

function BalanceScale() {
  const { l } = useLanguage();
  const [left, removeLeft] = useState(false);
  const [right, removeRight] = useState(false);
  const shift = (Number(left) - Number(right)) * 14;
  return <Prompt changed={left || right} matched={left && right}
    retry={l("The lighter pan moved up. How can you restore balance while still removing a tile?", "El platillo más ligero subió. ¿Cómo puedes equilibrar la balanza sin volver a colocar la ficha?")}
    reflection={l("The scale stayed level. How can your next step preserve equality?", "La balanza quedó nivelada. ¿Cómo puedes conservar la igualdad en tu paso?")}>
    <p>{l("Remove a tile from the left pan and keep the scale level. Tap a pan to remove or replace a tile.", "Quita una ficha del lado izquierdo y mantén el equilibrio. Toca un platillo para quitar o reponer una ficha.")}</p>
    <div className="scale-model">
      <svg viewBox="0 0 300 104" aria-hidden="true">
        <path d="M128 94L150 55L172 94Z" fill="currentColor" />
        <path d={`M50 ${55-shift}L250 ${55+shift}`} stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <circle cx="150" cy="55" r="6" stroke="currentColor" strokeWidth="3" fill="var(--surface)" />
      </svg>
      {[left, right].map((removed, i) => <button type="button" aria-pressed={removed}
        style={{top: (55 + (i ? shift : -shift)) / 104 * 100 + "%"}}
        aria-label={i ? l("Right pan", "Platillo derecho") : l("Left pan", "Platillo izquierdo")}
        key={i} onClick={() => i ? removeRight(!right) : removeLeft(!left)}>
        <span /><span /><span data-removed={removed} />
      </button>)}
    </div>
  </Prompt>;
}

function LikeTerms() {
  const { l } = useLanguage();
  const [selected, choose] = useState<string[]>([]);
  return <Prompt changed={selected.length > 0} matched={selected.length === 2 && selected.every(term => term.endsWith("m"))}
    retry={l("Check the letters, including any missing ones. Have you found every match?", "Compara las letras, incluso las que faltan. ¿Encontraste todas las coincidencias?")}
    reflection={l("Both terms count the same kind of object. Which terms in your work can be combined?", "Ambos términos cuentan el mismo tipo de objeto. ¿Qué términos puedes combinar en tu trabajo?")}>
    <p>{l("Select all the terms that can combine with m.", "Selecciona todos los términos que se pueden combinar con m.")}</p>
    <div className="model-choices">
      {["2m", "2", "3n", "5m"].map(term => <button type="button" key={term}
        aria-pressed={selected.includes(term)} onClick={() =>
          choose(selected.includes(term) ? selected.filter(t => t !== term) : [...selected, term])}>{term}</button>)}
    </div>
  </Prompt>;
}

function PlaceValue() {
  const { l } = useLanguage();
  const [offset, move] = useState(1);
  return <Prompt changed={offset !== 1} matched={offset === 0}
    retry={l("Which column should hold both decimal points?", "¿En qué columna deben quedar ambos puntos decimales?")}
    reflection={l("The place values now line up. Which digits are in the tenths column of your work?", "Los valores posicionales ya coinciden. ¿Qué dígitos están en la columna de las décimas de tu trabajo?")}>
    <p>{l("Slide the second number until equal place values line up.", "Mueve el segundo número para alinear las posiciones de igual valor.")}</p>
    <div className="decimal-model" role="img" aria-label={l("The lower decimal point is ", "El punto decimal inferior está ") +
      (offset === 0 ? l("aligned", "alineado") : offset < 0 ? l("to the left", "a la izquierda") : l("to the right", "a la derecha"))}>
      <div>18<b>.</b>40</div>
      <div style={{ transform: `translateX(${offset * 1.5}ch)` }}>06<b>.</b>25</div>
    </div>
    <div className="model-choices">
      <button type="button" disabled={offset <= -1} onClick={() => move(offset-1)}><ArrowLeft />{l("Left", "Izquierda")}</button>
      <button type="button" disabled={offset >= 1} onClick={() => move(offset+1)}>{l("Right", "Derecha")}<ArrowRight /></button>
    </div>
  </Prompt>;
}
