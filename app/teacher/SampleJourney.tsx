import type { SampleEvent } from "../../lib/tourEvent";
import { skills } from "../../lib/taxonomy";
import { useLanguage } from "../locale";

export function SampleJourney({ event }: { event: SampleEvent }) {
  const { l, tr } = useLanguage();
  const { skill, resolved, transfer } = event;
  const outcomes = {
    first: l("Correct on the first try", "Acierto al primer intento"),
    retry: l("Still practicing", "En práctica"),
    recovered: l("Correct after a retry", "Acierto al volver a intentarlo"),
  };
  const next = {
    first: l("Ask for a new example and an explanation of the rule.", "Pide otro ejemplo y una explicación de la regla."),
    retry: l("Revisit the model together before trying another example.", "Vuelvan al modelo antes de probar otro ejemplo."),
    recovered: l("Ask what changed on the retry. Check again tomorrow with a fresh example.", "Pregunta qué cambió en el segundo intento y vuelve a comprobarlo mañana con otro ejemplo."),
  };
  return <section className="sample-journey card" aria-labelledby="sample-journey">
    <h2 id="sample-journey">{l("Your walkthrough added one sample diagnosis", "El recorrido añadió un diagnóstico de muestra")}</h2>
    <dl>
      <div><dt>{l("Pattern", "Patrón")}</dt><dd>{tr(skills[skill][0])}</dd></div>
      <div><dt>{l("Original step", "Paso original")}</dt>
        <dd>{resolved ? l("Correction verified", "Corrección verificada") : l("Needs review", "Pendiente de revisión")}</dd></div>
      <div><dt>{l("First related problem", "Primer problema relacionado")}</dt>
        <dd>{resolved && transfer ? outcomes[transfer] : l("No attempt yet", "Sin intento todavía")}</dd></div>
    </dl>
    <p><strong>{l("Teacher prompt", "Pregunta docente")}</strong> · {resolved && transfer ? next[transfer] :
      resolved ? l("Try a new problem to see whether the idea carries over.", "Usa un problema nuevo para ver si se aplica la idea.") : tr(skills[skill][1])}</p>
    <small>{l(
      "This tab combines your example with a synthetic class. The weekly rate counts verified corrections only.",
      "Esta pestaña combina tu ejemplo con una clase simulada. La tasa semanal solo cuenta las correcciones verificadas.",
    )}</small>
  </section>;
}
