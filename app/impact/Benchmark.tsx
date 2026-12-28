"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Download, Microscope } from "lucide-react";
import type { BenchmarkReport, Outcome } from "../../lib/benchmark";
import baseline from "../../tests/fixtures/worksheet-baseline.json";
import { previewMath } from "../../lib/expression";
import { skills } from "../../lib/taxonomy";
import { useLanguage } from "../locale";
import { MathLine } from "../MathRenderer";
import "./benchmark.css";

const previous = new Map(Object.entries(baseline.byOutcome).flatMap(([key, ids]) => ids.map(id => [id, key as Outcome] as const)));

function Line({math}: {math:string}) {
  const latex = previewMath(math);
  return latex ? <MathLine s={latex}/> : <code>{math}</code>;
}

function download(report: BenchmarkReport) {
  const data = {
    description: "Synthetic worksheet tests only. Indexes are zero-based. Outside, earlier and uncertain responses earn no transition credit.",
    skills: skills.map(([name]) => name),
    baseline,
    ...report,
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:"application/json"}));
  a.download = "misconceptionai-synthetic-checks.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Benchmark({ report }: { report: BenchmarkReport }) {
  const { l, tr } = useLanguage();
  const {transitions, groups} = report;
  const [filter, choose] = useState<Outcome>("matched");
  const [position, select] = useState(0);
  const titles = {
    matched: l("Matched label", "Clasificación correcta"),
    outside: l("Unsupported", "Fuera de alcance"),
    earlier: l("Stopped earlier", "Parada anterior"),
    uncertain: l("Cause unclear", "Causa incierta"),
    different: l("Different label", "Otra categoría"),
    missed: l("Missed error", "Error omitido"),
  };
  const reasons = {
    matched: l("The second line changes the math in a way that matches the reference pattern. This is one possible explanation.", "La segunda línea cambia el cálculo siguiendo el patrón de referencia. Es una explicación posible."),
    outside: l("The checker could not verify this notation or type of math. A teacher should check the original work.", "El verificador no pudo evaluar esta notación o tipo de cálculo. Un docente debe revisar el trabajo."),
    earlier: l("The opening equality is already false. The checker stops there, so the intended second-line label earns no credit.", "La primera igualdad ya es falsa. El verificador se detiene y no recibe crédito por la segunda línea."),
    uncertain: l("The second line changes the math, but no single pattern explains it. The learner gets a general question.", "La segunda línea cambia el cálculo, pero ningún patrón único lo explica. El estudiante recibe una pregunta general."),
    different: l("The checker chose a different pattern. A teacher should review this mismatch.", "El verificador eligió otro patrón. Un docente debe revisar la diferencia."),
    missed: l("The checker accepted a change the reference flagged. This needs further review.", "El verificador aceptó un cambio marcado en la referencia. Requiere revisión."),
  };
  const counts = (Object.keys(titles) as Outcome[]).map(key => ({key, items:transitions.filter(row => row.outcome === key)})).filter(group => group.items.length);
  const active = counts.find(group => group.key === filter) ?? counts[0];
  const row = active.items[position] ?? active.items[0];
  const prior = previous.get(row.id);
  const matched = transitions.filter(row => row.outcome === "matched").length;
  const groupTitles = {valid:l("Valid work","Trabajo válido"), error:l("First error located","Primer error detectado"), unsupported:l("Invalid or unsupported work declined","Trabajo inválido o no admitido rechazado")};
  return <section className="card lab benchmark" id="validation">
    <small className="eyebrow"><Microscope aria-hidden="true"/>{l("Synthetic test results", "Resultados de pruebas sintéticas")}</small>
    <h2>{l("What happens on harder examples?", "¿Qué pasa en ejemplos más difíciles?")}</h2>
    <p>{l("Each pair has a target error on the second line. The worksheet checker must stop there and match the intended pattern. Select an outcome to examine the actual work.", "Cada par tiene un error objetivo en la segunda línea. El verificador debe detenerse allí y acertar el patrón. Elige un resultado para ver el ejemplo.")}</p>
    <div className="bench-summary">
      <div className="bench-stat">
        <strong>{matched} <span>/ {transitions.length}</span></strong>
        <span>{l("transitions matched", "transiciones correctas")}</span>
      </div>
      <p>{l(
        `The earlier version matched ${baseline.byOutcome.matched.length} of these ${previous.size} pairs. We used these examples to improve the checker. The comparison measures progress on this fixed set, not accuracy on new student work.`,
        `La versión anterior acertó ${baseline.byOutcome.matched.length} de estos ${previous.size} pares. Usamos estos ejemplos para mejorar el verificador. La comparación mide el avance en esta prueba fija. No mide la precisión con trabajos nuevos.`,
      )}</p>
    </div>
    <div className="bench-bar" aria-hidden="true">
      {counts.map(({key, items})=><span key={key} data-result={key} style={{flexGrow:items.length}} />)}
    </div>
    <div className="bench-filters" role="group" aria-label={l("Filter outcomes", "Filtrar resultados")}>
      {counts.map(({key, items})=><button type="button" key={key} aria-pressed={key === active.key} onClick={()=>{choose(key); select(0);}}>
        <i data-result={key} aria-hidden="true"/>{titles[key]} <b>{items.length}</b>
      </button>)}
    </div>
    <div className="bench-inspector">
      <div className="bench-nav">
        <b>{l("Case", "Caso")} {row.id} · {position + 1} / {active.items.length}</b>
        <div>
          <button type="button" disabled={active.items.length < 2} aria-label={l("Previous case", "Caso anterior")} onClick={()=>select((position + active.items.length - 1) % active.items.length)}><ArrowLeft aria-hidden="true"/></button>
          <button type="button" disabled={active.items.length < 2} aria-label={l("Next case", "Caso siguiente")} onClick={()=>select((position + 1) % active.items.length)}><ArrowRight aria-hidden="true"/></button>
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true" className="bench-example">
        <ol>
          {[row.before, row.after].map((math,i)=><li key={i} data-stop={row.index === i}><span>{i+1}</span><Line math={math}/></li>)}
        </ol>
        <div>
          <small>{l("Reference label", "Categoría de referencia")}</small>
          <b>{tr(skills[row.expected][0])}</b>
          <small>{l("Worksheet decision", "Decisión del verificador")}</small>
          <b>{row.detected === null || row.index === 0 ? titles[row.outcome] : tr(skills[row.detected][0])}</b>
          {prior && prior !== row.outcome && <em>{l("Previously", "Antes")} · {titles[prior]}</em>}
        </div>
      </div>
      <p>{reasons[active.key]}</p>
    </div>
    <details>
      <summary>{l("How reliable is the stopping point?", "¿Qué tan fiable es el punto de parada?")}</summary>
      <p>{l("A separate, fixed worksheet suite checks whether the app accepts valid work, finds the first error, or declines invalid math. These counts exclude classification and handwriting recognition.", "Otra prueba fija verifica si la aplicación acepta trabajo válido, ubica el primer error o rechaza cálculos inválidos. No evalúa la clasificación ni la lectura de escritura.")}</p>
      {(Object.keys(groups) as (keyof typeof groups)[]).map(key => <div className="bench-group" key={key}><span>{groupTitles[key]}</span><b>{groups[key].matches} / {groups[key].total}</b></div>)}
    </details>
    <div className="bench-foot">
      <small>{l("Computed for this build · Synthetic examples only", "Calculado para esta versión · Solo ejemplos sintéticos")}</small>
      <button type="button" onClick={()=>download(report)}><Download aria-hidden="true"/>{l("Download results", "Descargar resultados")} · JSON</button>
    </div>
  </section>;
}
