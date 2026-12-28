"use client";
import type { Match } from "../lib/classifier";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { X, ShieldCheck } from "lucide-react";
import { useLanguage } from "./locale";
import { MathLine } from "./MathRenderer";
import { skills } from "../lib/taxonomy";
export function Tour({
  step,
  children,
  done = false,
  outcome = "review",
}: {
  step: number;
  children?: ReactNode;
  done?: boolean;
  outcome?: "valid" | "corrected" | "review";
}) {
  const { l } = useLanguage(),
    path = usePathname();
  const titles = [
    l("Review sample work", "Revisa una muestra"),
    outcome === "valid" ? l("The steps agree", "Los pasos coinciden") :
      outcome === "corrected" ? l("Test the same idea again", "Vuelve a probar la misma idea") :
        l("Inspect the first misstep", "Revisa el primer error"),
    l("Plan a class warm-up", "Prepara una actividad"),
  ];
  const notes = [
    l(
      "Compare the handwriting with the prepared transcription, then check the steps.",
      "Compara la escritura con la transcripción preparada y revisa los pasos.",
    ),
    outcome === "valid" ? l("Can you justify each step? Edit the work to test another path.", "¿Puedes justificar cada paso? Edita el trabajo para explorar otro camino.") :
    outcome === "corrected" ? l("Try a related problem when available, then see what a teacher could use tomorrow.", "Prueba un ejercicio relacionado si está disponible y mira cómo usaría el informe un docente.") : l(
      "Check the first change that breaks the math. Use a hint, then try a correction.",
      "Revisa el primer cambio que rompe la equivalencia. Usa una pista e intenta corregirlo.",
    ),
    done
      ? l(
          "Walkthrough complete. Try projecting the discussion questions.",
          "Recorrido completo. Proyecta las preguntas para debatir.",
        )
      : l(
          "Generate a five-minute activity from the top two patterns in this sample class.",
          "Genera una actividad de cinco minutos basada en los dos errores más frecuentes.",
        ),
  ];
  return (
    <section
      className="tour"
      aria-label={l("Guided walkthrough", "Recorrido guiado")}
    >
      <div>
        <small>
          {l("Guided walkthrough", "Recorrido guiado")} · {step}/3
        </small>
        <div className="stepsBar" aria-hidden="true">
          {titles.map((t, i) => (
            <span key={t} className={i < step ? "filled" : ""} />
          ))}
        </div>
        <h2>{titles[step - 1]}</h2>
        <p>{notes[step - 1]}</p>
      </div>
      <div className="tourActions">{children}</div>
      <a
        className="closeTour"
        href={path}
        aria-label={l("Exit walkthrough", "Salir del recorrido")}
      >
        <X size={18} />
      </a>
    </section>
  );
}
export type Extracted = { latex: string; confidence?: number };
export function Explain({
  match,
  prepared,
  work,
  scan,
  skill,
  index,
  demo,
  taxonomyId,
  passed,
  uncertain,
}: {
  match?: Match;
  prepared?: string[];
  work: string[];
  scan: (Extracted | null)[];
  skill: number;
  index: number;
  demo: boolean;
  taxonomyId: string;
  passed: boolean;
  uncertain: boolean;
}) {
  const { l, tr } = useLanguage();
  const explanations = {
    agrees: l("The trained model independently picked the same pattern.", "El modelo entrenado también eligió ese patrón de forma independiente."),
    different: l("The model preferred a different pattern. The question follows the visible operation. Ask a teacher if that explanation feels off.", "El modelo prefirió otro patrón. La pregunta sigue la operación visible. Consulta a tu docente si la explicación no te convence."),
    unclear: l("The model could not pick a clear pattern.", "El modelo no encontró un patrón claro."),
    untrained: l("This topic is outside the six labels the model learned. The question comes from the math rule.", "Este tema queda fuera de las seis categorías aprendidas. La pregunta se basa en la regla matemática."),
    multiple: l("More than one rule fits the change. A general question leaves room for your explanation.", "Varias reglas explican el cambio. Una pregunta general te permite explicar tus motivos."),
    unverified: l("The closest example lacks matching mathematical evidence. No category was assigned.", "El ejemplo más cercano no tiene evidencia matemática suficiente. No se asignó una categoría."),
  };
  return (
    <details className="explain">
      <summary>
        {l("How AI Diagnosed This", "Cómo se hizo el diagnóstico")}
      </summary>
      <p>
        {demo
          ? l(
              "Demo · Math check + trained classifier",
              "Demo · Verificación y clasificación entrenada",
            )
          : l("Model-assisted review", "Revisión con IA")}{" "}
        ·{" "}
        {index > 0
          ? l(
              "The first change that failed the check was between steps ",
              "El primer cambio que no pasó la revisión fue entre los pasos ",
            ) +
            index +
            l(" and ", " y ") +
            (index + 1)
          : l(
              "The opening statement failed the check.",
              "La primera línea no pasó la revisión.",
            )}
      </p>

      {match && (
        <div className="modelNote">
          <b>
            {uncertain
              ? l("No reliable category", "Sin categoría fiable")
              : l("Closest pattern · ", "Patrón más cercano · ") +
                tr(skills[skill][0])}
          </b>
          <p>
            {l(
              "The checker looks for a single operation that explains the change. A model compares other changes with synthetic examples. Similarity alone cannot assign a skill.",
              "El verificador busca una operación que explique el cambio. Un modelo compara otros cambios con ejemplos sintéticos. La semejanza por sí sola no permite asignar una habilidad.",
            )}
          </p>
          {match.source === "operation" && <p>{l(
                "Matched a mathematical operation.",
                "Coincidió con una operación matemática.",
              )}</p>}
          {match.comparison && <p>{explanations[match.comparison]}</p>}
          {match.comparison !== "untrained" && <small>
            {l("Top similarity", "Similitud máxima")} · {match.similarity}/100.{" "}
            {l("This measures resemblance to training patterns. It cannot tell us what you were thinking.", "Esto mide la semejanza con patrones de entrenamiento. No puede saber qué pensabas.")}
          </small>}
          <a href="/impact#evidence" target="_blank" rel="noreferrer">
            {l("See model tests ↗", "Ver las pruebas ↗")}
          </a>
        </div>
      )}
      <b>{l("Transcription checked", "Transcripción revisada")}</b>
      {work.map((latex, i) => (
        <div key={i} className="evidence">
          <code>{latex}</code>
          <small>
            {prepared?.[i] === latex
              ? l(
                  "Matches the prepared transcription",
                  "Coincide con la transcripción preparada",
                )
              : scan[i] && scan[i].latex !== latex
                ? l("Edited after handwriting scan", "Editado después del escaneo")
                : scan[i]?.confidence != null
                  ? l("Handwriting estimate ", "Estimación de escritura ") + (100 * scan[i].confidence).toFixed(1) + "%"
                  : scan[i]
                    ? l("Handwriting scan · no estimate provided", "Escaneo de escritura · sin estimación")
                    : l("Entered manually", "Introducido manualmente")}
          </small>
        </div>
      ))}
      <p>
        {l("Taxonomy ID", "Código de clasificación")}{" "}
        <code>
          {uncertain ? l("Unclassified", "Sin clasificar") : taxonomyId}
        </code>
      </p>
      {passed && (
        <b className="safety">
          <ShieldCheck />
          {l(
            "Feedback passed the wording check",
            "La redacción de las pistas pasó la revisión",
          )}
        </b>
      )}
      <small>
        {l(
          "Checked the question and three hints against approved guidance for this skill.",
          "Se verificaron la pregunta y las tres pistas con las guías aprobadas.",
        )}
      </small>
    </details>
  );
}
