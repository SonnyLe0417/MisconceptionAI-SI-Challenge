"use client";
import {
  ScanLine,
  ListChecks,
  Tags,
  ChartNoAxesCombined,
  LockKeyhole,
  ShieldCheck,
  Users,
  Accessibility,
} from "lucide-react";
import Evidence from "./Evidence";
import { useLanguage } from "../locale";
import type { ReactNode } from "react";
export default function Impact({children}: {children: ReactNode}) {
  const { l } = useLanguage();
  const pipeline = [
    [
      l("Handwriting OCR", "Reconocimiento óptico"),
      l(
        "Review the extracted math line by line. Demo samples use prepared transcriptions.",
        "Revisa cada línea. Las muestras de la demo usan transcripciones preparadas.",
      ),
    ],
    [
      l("Step verification", "Verificación de pasos"),
      l(
        "Compare steps in order. Stop at the first change that breaks the math.",
        "Compara los pasos en orden y detente en el primer error.",
      ),
    ],
    [
      l("Misconception classifier", "Clasificación del error"),
      l(
        "Rules check for a specific operation. A small learned model can compare ambiguous changes with examples, but a similarity score alone never assigns a worksheet skill.",
        "Las reglas buscan una operación específica. Un modelo compara cambios ambiguos con ejemplos. La semejanza por sí sola no asigna una habilidad.",
      ),
    ],
    [
      l("Adaptive practice", "Práctica adaptativa"),
      l(
        "After a correction, the first scoreable try on each new problem updates a skill estimate. Retries are for learning and do not inflate the estimate.",
        "Tras corregir, el primer intento evaluable de cada problema actualiza una estimación. Los reintentos ayudan a practicar sin inflar el resultado.",
      ),
    ],
  ];
  const policies = [
    [
      l("What stays private", "Privacidad"),
      l(
        "Independent worksheets and student drafts stay private. A classroom teacher can see work the student turns in and the roster’s display names and completion status. The legacy class report stores diagnosis metadata with a pseudonymous roster ID.",
        "Las hojas independientes y los borradores se mantienen privados. El docente de la clase puede ver el trabajo entregado, los nombres visibles y el estado de las tareas. El informe de clase anterior guarda metadatos del diagnóstico con un identificador seudónimo.",
      ),
    ],
    [
      l("How hints stay safe", "Seguridad de las pistas"),
      l(
        "The worksheet checker verifies the steps and uses reviewed questions and hints. When the cause is uncertain, it asks the student to examine their reasoning.",
        "El verificador revisa los pasos y usa preguntas y pistas aprobadas. Cuando la causa no está clara, pide al estudiante que revise su razonamiento.",
      ),
    ],
    [
      l("Before classroom use", "Antes de usar en clase"),
      l(
        "Account classrooms use email verification and classroom membership. Only authorized teachers can view their class reports. Worksheet checks in Classroom use the local checker. If a legacy classroom uses a connected AI provider, review its handling of worksheet images and math text before submitting real student work.",
        "Las clases con cuentas requieren verificación del correo y pertenencia a la clase. Solo los docentes autorizados pueden ver los informes de su clase. Las hojas en Clase se revisan con el verificador local. Si una clase anterior usa un proveedor de IA, revisa cómo trata las imágenes y el texto matemático antes de enviar trabajo de estudiantes.",
      ),
    ],
    [
      l("Student control", "Control del estudiante"),
      l(
        "Place the paper on a stable surface. Cover names and faces before scanning. Students can type instead, correct any line or ask a teacher to review a suggestion. Sign out on shared devices. Never grade a student from a predicted label.",
        "Coloca la hoja en una superficie estable. Cubre nombres y rostros. Puedes escribir, corregir una línea o pedir revisión docente. Cierra sesión en equipos compartidos. Nunca califiques a un estudiante a partir de una predicción.",
      ),
    ],
  ];
  return (
    <>
      <section className="mission">
        <small className="eyebrow">
          {l("Impact & responsible AI", "Impacto e IA responsable")}
        </small>
        <h1>
          {l(
            "One wrong step can hide a lot of good thinking.",
            "Un error puede ocultar muchos aciertos.",
          )}
        </h1>
        <p>
          {l(
            "A teacher collecting a class of worksheets can see who missed a problem. Finding where each student got stuck takes longer. MisconceptionAI flags one transition, asks the student to rethink it and groups recurring difficulties into a five-minute class activity.",
            "Al revisar trabajos, el docente ve quién falló. Localizar el paso exacto requiere más tiempo. MisconceptionAI señala una transición, invita a revisarla y reúne las dificultades comunes en una actividad de cinco minutos.",
          )}
        </p>
        <div className="actions">
          <a href="/?judge=1" className="primary">
            {l("Try the guided demo", "Probar la demo guiada")}
          </a>
          <a href="/review">
            {l("Review work before the AI", "Revisar antes que la IA")}
          </a>
          <a href="#validation">{l("See test results ↓", "Ver resultados ↓")}</a>
          <a href="/walkthrough.mp4">{l("Watch walkthrough", "Ver recorrido en inglés")}</a>
          <a href="/walkthrough.txt">{l("Transcript", "Transcripción en inglés")}</a>
        </div>
      </section>
      <h2>
        {l(
          "From a worksheet to a teaching decision",
          "Del ejercicio a la decisión docente",
        )}
      </h2>
      <ol className="pipeline">
        {pipeline.map(([name, text], i) => {
          const Icon = [ScanLine, ListChecks, Tags, ChartNoAxesCombined][i];
          return (
            <li className="card" key={i}>
              <Icon />
              <small>0{i + 1}</small>
              <h2>{name}</h2>
              <p>{text}</p>
            </li>
          );
        })}
      </ol>
      <section className="card comparisonNotes">
        <h2>
          {l(
            "Same wrong answer. Different mistakes.",
            "Misma respuesta incorrecta. Errores distintos.",
          )}
        </h2>
        <p>
          {l(
            "Could a grader see the difference without the middle step? Try predicting the first error in two pieces of work.",
            "¿Se puede ver la diferencia sin el paso intermedio? Intenta localizar el primer error en dos trabajos.",
          )}
        </p>
        <a className="primary" href="/compare">
          {l("Compare two students →", "Comparar dos estudiantes →")}
        </a>
      </section>
      {children}
      <Evidence />
      <section className="card comparisonNotes">
        <h2>
          {l("Research behind the design", "Fundamentos de investigación")}
        </h2>
        <p>
          <a href="https://nces.ed.gov/nationsreportcard/subject/publications/stt2024/pdf/2024219NP8.pdf">
            NAEP 2024
          </a>{" "}
          ·{" "}
          {l(
            "41% of U.S. public school eighth graders scored below NAEP Basic in math. This national figure gives context. A local pilot would need its own baseline.",
            "El 41 % de estudiantes de octavo grado de escuelas públicas de EE. UU. quedó por debajo del nivel básico en matemáticas. Un estudio local necesita sus propios datos iniciales.",
          )}
        </p>
        <p>
          <a href="https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/wwc_algebra_summary_072115.pdf">
            What Works Clearinghouse
          </a>{" "}
          ·{" "}
          {l(
            "The algebra guide recommends discussing errors in worked examples. The comparison lab asks learners to locate the first change that breaks equivalence before reading feedback.",
            "La guía de álgebra recomienda discutir errores en ejemplos resueltos. El laboratorio invita a identificar el primer cambio que rompe la equivalencia antes de ver comentarios.",
          )}
        </p>
        <p>
          <a href="https://ies.ed.gov/learn/blog/transforming-fraction-instruction-grade-6-math-teaching-fractions-toolkit">IES · Teaching Fractions</a>{" "}
          · {l("Students can partition two strips into equal units before returning to their own fractions.", "Los estudiantes pueden dividir dos tiras en unidades iguales antes de volver a sus fracciones.")}
        </p>
        <p>
          <a href="https://doi.org/10.1007/BF01099821">Corbett &amp; Anderson · Knowledge tracing</a>{" "}
          · {l("The demo starts each skill at 35% and assumes a 10% slip rate, 20% guess rate and 12% learning probability. These illustrative parameters have yet to be calibrated with learners.", "La demo empieza en 35% y supone un 10% de descuidos, 20% de aciertos al azar y 12% de aprendizaje. Estos parámetros ilustrativos aún no se han calibrado con estudiantes.")}
        </p>
      </section>
      <section className="pilot card">
        <h2>
          {l(
            "What would count as classroom impact?",
            "¿Cómo medir el impacto en clase?",
          )}
        </h2>
        <p>
          {l(
            "In a school-approved pilot, compare ordinary feedback with guided questions on matched problems. Ask teachers to label the first error independently. Measure corrections without help, success on a new problem a week later, and minutes spent reviewing work. Check results separately by language and input method.",
            "En una prueba autorizada, compara los comentarios habituales con preguntas guiadas en ejercicios similares. Pide a docentes que identifiquen el primer error de forma independiente. Mide las correcciones autónomas, el desempeño una semana después y el tiempo de revisión. Compara los idiomas y métodos de entrada.",
          )}
        </p>
        <strong>
          {l(
            "Proposed pilot · No classroom outcomes claimed",
            "Prueba propuesta · Sin resultados de aula todavía",
          )}
        </strong>
      </section>
      <div className="split policies" id="privacy">
        {policies.map(([name, text], i) => {
          const Icon = [LockKeyhole, ShieldCheck, Users, Accessibility][i];
          return (
            <section key={i} className="card">
              <Icon />
              <h2>{name}</h2>
              <p>{text}</p>
            </section>
          );
        })}
      </div>
      <footer className="credits">
        <b>{l("Methods & credits", "Métodos y créditos")}</b>
        <p>
          {l(
            "Built with coding assistance from OpenAI Codex. The demo uses synthetic data, a nearest-centroid classifier and Bayesian knowledge tracing. No external language model is needed for the guided tour.",
            "Creado con ayuda de OpenAI Codex. La demo usa datos sintéticos, un clasificador de centroides y seguimiento bayesiano. El recorrido no requiere un modelo de lenguaje externo.",
          )}
        </p>
        <a href="https://orise.orau.gov/si-challenge/complete-the-challenge/requirements.html">
          {l(
            "Presidential SI Challenge requirements ↗",
            "Requisitos del concurso SI ↗",
          )}
        </a>
      </footer>
    </>
  );
}
