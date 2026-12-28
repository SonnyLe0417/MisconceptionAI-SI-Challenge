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
      l("Photo OCR & transcription", "OCR y transcripción"),
      l(
        "Upload, drop, paste, or sketch math; review every line or word problem before checking. Demo samples use prepared transcriptions.",
        "Sube, arrastra, pega o dibuja ejercicios; revisa cada línea o problema antes de comprobar. Las muestras usan transcripciones preparadas.",
      ),
    ],
    [
      l("Neuro-symbolic verification", "Verificación neuro-simbólica"),
      l(
        "Exact rational and affine math verifies arithmetic and one-variable equations with zero hallucination; word problems and advanced topics route to Universal AI review with clear badges.",
        "El motor racional y afín exacto verifica aritmética y ecuaciones de una variable sin alucinaciones; los problemas verbales y temas avanzados pasan a IA universal con etiquetas claras.",
      ),
    ],
    [
      l("Misconception coaching & deferral", "Orientación y abstención"),
      l(
        "Pattern rules plus a 136-pair nearest-centroid model diagnose core errors and defer when uncertain; Universal AI provides per-item Socratic coaching and follow-up Q&A.",
        "Reglas matemáticas y un modelo de centroides de 136 pares diagnostican errores base y se abstienen ante la duda; la IA universal ofrece pistas socráticas por ítem y seguimiento.",
      ),
    ],
    [
      l("Correction & adaptive practice", "Corrección y práctica"),
      l(
        "Students revise their own work and try fresh problems with Bayesian estimates that update on the first scoreable attempt without punishing retries.",
        "Los estudiantes corrigen su trabajo y prueban problemas nuevos con estimaciones bayesianas que se actualizan solo en el primer intento evaluable.",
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
            {l("Try Guided Walkthrough", "Probar recorrido guiado")}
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
      <section className="card comparisonNotes architecture-compare">
        <h2>
          {l(
            "Why hybrid neuro-symbolic AI?",
            "¿Por qué IA híbrida neuro-simbólica?",
          )}
        </h2>
        <div className="tableScroll" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>{l("Capability", "Capacidad")}</th>
                <th>{l("Answer-only grader", "Corrector de respuesta")}</th>
                <th>{l("General LLM chat", "Chat de IA general")}</th>
                <th className="arch-highlight">MisconceptionAI</th>
              </tr>
            </thead>
            <tbody>
              {[
                [
                  l("First-step localization", "Localiza el primer error"),
                  l("No — marks final answer only", "No: solo califica el final"),
                  l("Inconsistent", "Inconsistente"),
                  l("Yes — isolates first invalid step", "Sí: aísla el primer paso inválido"),
                ],
                [
                  l("Zero-hallucination core algebra", "Álgebra base sin alucinaciones"),
                  l("Partial (final value)", "Parcial (valor final)"),
                  l("No — can miscalculate", "No: puede equivocarse"),
                  l("Yes — exact rational & affine math", "Sí: matemática racional y afín exacta"),
                ],
                [
                  l("Any math topic & word problems", "Cualquier tema y problemas verbales"),
                  l("No — fixed templates", "No: plantillas fijas"),
                  l("Yes", "Sí"),
                  l("Yes — Universal AI mode + OCR", "Sí: modo IA universal + OCR"),
                ],
                [
                  l("Socratic anti-cheating guardrails", "Pistas socráticas sin regalar respuesta"),
                  l("No", "No"),
                  l("Often dumps answers", "Suele dar la respuesta"),
                  l("Allowlisted hints + coaching prompts", "Pistas filtradas y preguntas guía"),
                ],
                [
                  l("Honest uncertainty deferral", "Abstención honesta ante duda"),
                  l("No", "No"),
                  l("Rarely defers", "Rara vez duda"),
                  l("Yes — explicit general prompt", "Sí: pregunta general explícita"),
                ],
                [
                  l("Privacy & transparency", "Privacidad y transparencia"),
                  l("Varies", "Varía"),
                  l("Often opaque", "Suele ser opaco"),
                  l("No guest storage + mode badges", "Sin guardado de invitados + etiquetas"),
                ],
              ].map(([cap, grader, llm, ours]) => (
                <tr key={cap}>
                  <td><strong>{cap}</strong></td>
                  <td>{grader}</td>
                  <td>{llm}</td>
                  <td className="arch-highlight">{ours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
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
      <section className="card" id="viability" style={{ marginTop: 24, display: "grid", gap: 14 }}>
        <h2>
          {l(
            "Viability, limitations & deployment roadmap",
            "Viabilidad, limitaciones y hoja de ruta de despliegue",
          )}
        </h2>
        <div className="split" style={{ gap: 16 }}>
          <div>
            <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
              {l("Working today", "Funcional hoy")}
            </h3>
            <p style={{ margin: 0 }}>
              {l(
                "Exact symbolic checking across 17 core skills, verbatim photo transcription, step-by-step worked solutions with Socratic mistake coaching, interactive SVG visual models, BKT adaptive practice, and AES-256-GCM encrypted user API keys.",
                "Verificación simbólica exacta en 17 habilidades clave, transcripción literal de fotos, soluciones paso a paso con orientación socrática, modelos visuales SVG interactivos, práctica adaptativa BKT y claves API cifradas con AES-256-GCM.",
              )}
            </p>
          </div>
          <div>
            <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
              {l("Current limitations", "Limitaciones actuales")}
            </h3>
            <p style={{ margin: 0 }}>
              {l(
                "Automated benchmarks use fixed synthetic cases and do not yet prove classroom learning gains; messy handwriting may still need manual edits; the local classifier does not train on student submissions.",
                "Las evaluaciones automáticas usan casos sintéticos fijos y aún no demuestran mejoras de aprendizaje en el aula; la letra manuscrita compleja puede requerir edición manual; el clasificador local no se entrena con entregas de estudiantes.",
              )}
            </p>
          </div>
        </div>
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
            {l("Path to school deployment", "Camino al despliegue escolar")}
          </h3>
          <p style={{ margin: 0 }}>
            {l(
              "District FERPA/COPPA review, parental/guardian consent workflow, verified data-retention and deletion schedule, accessibility audit, and a teacher-reviewed opt-in classroom pilot.",
              "Revisión distrital FERPA/COPPA, flujo de consentimiento de madres/padres o tutores, calendario verificado de retención y eliminación de datos, auditoría de accesibilidad y piloto voluntario revisado por docentes.",
            )}
          </p>
        </div>
      </section>
      <section className="card" id="references" style={{ marginTop: 24, display: "grid", gap: 12 }}>
        <h2>
          {l(
            "Research references & acknowledgements",
            "Referencias de investigación y reconocimientos",
          )}
        </h2>
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
            {l("Research references", "Referencias")}
          </h3>
          <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4, lineHeight: 1.5 }}>
            <li>
              {l(
                "National Center for Education Statistics (2024). NAEP Mathematics Report Card, Grade 8.",
                "National Center for Education Statistics (2024). NAEP Mathematics Report Card, Grade 8.",
              )}
            </li>
            <li>
              {l(
                "What Works Clearinghouse, IES. Teaching Strategies for Improving Algebra Knowledge in Middle and High School Students.",
                "What Works Clearinghouse, IES. Teaching Strategies for Improving Algebra Knowledge in Middle and High School Students.",
              )}
            </li>
            <li>
              {l(
                "Institute of Education Sciences. Teaching Fractions Toolkit.",
                "Institute of Education Sciences. Teaching Fractions Toolkit.",
              )}
            </li>
            <li>
              {l(
                "Corbett, A. T., & Anderson, J. R. (1994). Knowledge Tracing: Modeling the Acquisition of Procedural Knowledge. User Modeling and User-Adapted Interaction.",
                "Corbett, A. T., & Anderson, J. R. (1994). Knowledge Tracing: Modeling the Acquisition of Procedural Knowledge. User Modeling and User-Adapted Interaction.",
              )}
            </li>
          </ol>
        </div>
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
            {l("Technologies & AI transparency", "Tecnologías y transparencia de IA")}
          </h3>
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            {l(
              "Built with Next.js, React, TypeScript, Tailwind CSS, KaTeX, Recharts, Prisma, and Supabase, with optional Google Gemini or OpenAI APIs for vision OCR and multi-topic tutoring. Student submissions are never used to train models.",
              "Construido con Next.js, React, TypeScript, Tailwind CSS, KaTeX, Recharts, Prisma y Supabase, con APIs opcionales de Google Gemini u OpenAI para OCR visual y tutoría multitema. Las entregas de estudiantes nunca se usan para entrenar modelos.",
            )}
          </p>
        </div>
      </section>
      <footer className="credits">
        <b>{l("Methods & credits", "Métodos y créditos")}</b>
        <p>
          {l(
            "Hybrid neuro-symbolic architecture: deterministic rational/affine checker, a 136-pair nearest-centroid classifier, Bayesian knowledge tracing, and optional Gemini/OpenAI vision OCR and Universal AI tutoring. No external model is needed for the guided walkthrough, and no classroom learning gains are claimed.",
            "Arquitectura híbrida neuro-simbólica: verificador racional y afín determinista, clasificador de centroides de 136 pares, seguimiento bayesiano y OCR/tutoría universal opcional con Gemini u OpenAI. El recorrido guiado no requiere un modelo externo y no se afirman mejoras de aprendizaje en el aula.",
          )}
        </p>
      </footer>
    </>
  );
}
