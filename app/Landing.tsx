"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, FileText, GraduationCap, LockKeyhole, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import { AccountForm } from "./classroom/Account";
import { useAccount } from "./AccountState";
import { useLanguage } from "./locale";
import "./classroom/classroom.css";
import "./landing.css";

type QuickExample = {
  tab: [string, string];
  title: [string, string];
  step1: string;
  step1Label: [string, string];
  step2Before: string;
  step2Highlight: string;
  step2After: string;
  question: [string, string];
  choices: string[];
  answer: string;
  foundMsg: [string, string];
  feedback: Record<string, [string, string]>;
  href: string;
};

const QUICK_EXAMPLES: QuickExample[] = [
  {
    tab: ["Distribution", "Distribución"],
    title: ["The distributive property", "La propiedad distributiva"],
    step1: "2(x + 3) = 14",
    step1Label: ["Starting equation", "Ecuación inicial"],
    step2Before: "2x + ",
    step2Highlight: "3",
    step2After: " = 14",
    question: [
      "Which part missed the outside factor?",
      "¿Qué parte se quedó sin el factor externo?",
    ],
    choices: ["2x", "3", "14"],
    answer: "3",
    foundMsg: [
      "You found the missed term. How would you rewrite the whole line?",
      "Encontraste el término. ¿Cómo reescribirías toda la línea?",
    ],
    feedback: {
      "2x": [
        "The x already has a factor of 2. What else was in the group?",
        "La x ya tiene un factor de 2. ¿Qué más había en el grupo?",
      ],
      "14": [
        "Look inside the parentheses on the left. Which term stayed unchanged?",
        "Mira dentro del paréntesis de la izquierda. ¿Qué término quedó igual?",
      ],
    },
    href: "/workspace?judge=1",
  },
  {
    tab: ["Fractions", "Fracciones"],
    title: ["Adding fractions", "Suma de fracciones"],
    step1: "1/2 + 1/3",
    step1Label: ["Starting expression", "Expresión inicial"],
    step2Before: "2/",
    step2Highlight: "5",
    step2After: "",
    question: [
      "Which part combined the denominators directly?",
      "¿Qué parte sumó los denominadores directamente?",
    ],
    choices: ["2", "5", "1/2"],
    answer: "5",
    foundMsg: [
      "You spotted it. Denominators describe piece size—what common size works for both?",
      "Lo identificaste. Los denominadores indican el tamaño de las partes: ¿qué tamaño común sirve?",
    ],
    feedback: {
      "2": [
        "Adding numerators happens after the pieces match size. Look below the fraction bar.",
        "Los numeradores se suman cuando las partes tienen el mismo tamaño. Mira debajo de la barra.",
      ],
      "1/2": [
        "That is one of the original fractions in step 1. Which number in step 2 changed the piece size?",
        "Esa es una de las fracciones iniciales del paso 1. ¿Qué número del paso 2 cambió el tamaño?",
      ],
    },
    href: "/workspace",
  },
  {
    tab: ["Negatives", "Negativos"],
    title: ["Negative signs", "Signos negativos"],
    step1: "7 − (−4) + 2",
    step1Label: ["Starting expression", "Expresión inicial"],
    step2Before: "7 ",
    step2Highlight: "− 4",
    step2After: " + 2",
    question: [
      "Which sign did not flip when subtracting a negative?",
      "¿Qué signo no cambió al restar un negativo?",
    ],
    choices: ["7", "− 4", "+ 2"],
    answer: "− 4",
    foundMsg: [
      "Right. Subtracting a negative reverses direction. How would you rewrite that term?",
      "Bien. Restar un negativo invierte la dirección. ¿Cómo reescribirías ese término?",
    ],
    feedback: {
      "7": [
        "The starting value didn’t change. Look at what happened to the subtraction of −4.",
        "El valor inicial no cambió. Mira qué pasó al restar −4.",
      ],
      "+ 2": [
        "That final addition stayed intact. Look at the middle term with the double negative.",
        "Esa suma final se mantuvo igual. Mira el término del medio con el doble negativo.",
      ],
    },
    href: "/workspace",
  },
  {
    tab: ["Quadratics", "Cuadráticas"],
    title: ["Factoring quadratics", "Factorización cuadrática"],
    step1: "x² + 5x + 6 = 0",
    step1Label: ["Starting equation", "Ecuación inicial"],
    step2Before: "(x + 2)(x + ",
    step2Highlight: "4",
    step2After: ") = 0",
    question: [
      "Which number does not multiply with 2 to make 6?",
      "¿Qué número no da 6 al multiplicarse por 2?",
    ],
    choices: ["x", "2", "4"],
    answer: "4",
    foundMsg: [
      "Good catch. Both factors must multiply to the constant term and add to the middle term.",
      "Buen ojo. Los dos factores deben multiplicarse para dar el término constante y sumar el término del medio.",
    ],
    feedback: {
      "x": [
        "The variable multiplies correctly to give x². Check the constant numbers inside the parentheses.",
        "La variable multiplica bien para dar x². Revisa los números constantes dentro de los paréntesis.",
      ],
      "2": [
        "2 can stay — what number pairs with 2 so the product is 6 and the sum is 5?",
        "El 2 puede quedarse: ¿qué número acompaña al 2 para que el producto sea 6 y la suma sea 5?",
      ],
    },
    href: "/workspace",
  },
];

function QuickCheck() {
  const { es, l } = useLanguage();
  const [exampleIndex, setExampleIndex] = useState(0);
  const [choice, select] = useState("");
  const example = QUICK_EXAMPLES[exampleIndex];
  const success = choice === example.answer;
  const fallbackPrompt = example.feedback[choice];
  return (
    <figure className="landing-example">
      <div className="landing-example-head">
        <figcaption><FileText aria-hidden="true" /> {l("Try the example", "Prueba el ejemplo")}</figcaption>
        <div
          className="landing-example-tabs"
          role="tablist"
          aria-label={l("Sample examples", "Ejemplos")}
        >
          {QUICK_EXAMPLES.map((item, i) => (
            <button
              key={item.tab[0]}
              type="button"
              role="tab"
              aria-selected={exampleIndex === i}
              tabIndex={exampleIndex === i ? 0 : -1}
              onKeyDown={(event) => {
                const count = QUICK_EXAMPLES.length;
                const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 :
                  event.key === "ArrowRight" ? (i + 1) % count :
                  event.key === "ArrowLeft" ? (i + count - 1) % count : null;
                if (next === null) return;
                event.preventDefault();
                const tab = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next];
                tab?.focus();
                tab?.click();
              }}
              onClick={() => {
                setExampleIndex(i);
                select("");
              }}
            >
              {item.tab[es ? 1 : 0]}
            </button>
          ))}
        </div>
      </div>
      <div className="landing-sheet">
        <strong className="landing-sheet-title">{example.title[es ? 1 : 0]}</strong>
        <ol className="landing-steps" role="list">
          <li>
            <span className="landing-step-number" aria-hidden="true">1</span>
            <span className="landing-equation">{example.step1}</span>
            <small>{example.step1Label[es ? 1 : 0]}</small>
          </li>
          <li className="landing-misstep">
            <span className="landing-step-number" aria-hidden="true">2</span>
            <span className="landing-equation">
              {example.step2Before}
              {success ? <mark>{example.step2Highlight}</mark> : example.step2Highlight}
              {example.step2After}
            </span>
            <small>{l("First mistake", "Primer error")}</small>
          </li>
        </ol>
        <div className="landing-hint" data-found={success}>
          <strong id="spot-question">{example.question[es ? 1 : 0]}</strong>
          <div role="group" aria-labelledby="spot-question" className="spot-choices">
            {example.choices.map(part => <button type="button" key={part} aria-pressed={choice === part}
              onClick={() => select(part)}>{part}</button>)}
            {choice && <button type="button" onClick={() => select("")} aria-label={l("Reset example", "Reiniciar ejemplo")}>
              <RotateCcw aria-hidden="true" />
            </button>}
          </div>
          <p aria-live="polite">
            {success
              ? example.foundMsg[es ? 1 : 0]
              : fallbackPrompt
                ? fallbackPrompt[es ? 1 : 0]
                : l("Choose a part of step 2 to check your thinking.", "Elige una parte del paso 2 para comprobar tu idea.")}
          </p>
          {success && <a className="spot-next" href={example.href}>
            {l("Try your correction", "Prueba tu corrección")} <ArrowRight aria-hidden="true" />
          </a>}
        </div>
      </div>
    </figure>
  );
}

export default function Landing() {
  const { l } = useLanguage();
  const { session, sessionError, refreshAccount } = useAccount();
  const [mode, setMode] = useState<"signin" | "signup" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);

  useEffect(() => {
    const panel = dialog.current;
    if (mode && panel && !panel.open) panel.showModal();
  }, [mode]);

  async function run(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : l("Please try again.", "Inténtalo de nuevo."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <div className="landing">
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-intro">
        <h1 id="landing-title">
          {l(
            "AI shouldn’t do students’ math. It should diagnose how they think.",
            "La IA no debe hacer la tarea. Debe diagnosticar cómo piensan los estudiantes.",
          )}
        </h1>
        <p>{l(
          "Upload a photo, sketch, or type any math problem. Exact symbolic math verifies core algebra, while Universal AI coaches word problems, sequences, geometry, calculus, and more.",
          "Sube una foto, dibuja o escribe cualquier problema matemático. La verificación simbólica exacta revisa el álgebra base y la IA universal guía problemas verbales, sucesiones, geometría, cálculo y más.",
        )}</p>
        <div className="landing-actions">
          <a className="primary" href="/workspace">
            {l("Try Student Workspace", "Probar espacio de trabajo")} <ArrowRight aria-hidden="true" />
          </a>
          <a className="landing-secondary" href="/workspace?judge=1">
            {l("Try Sample Problem", "Probar ejemplo guiado")}
          </a>
          {session?.signedIn ? <a className="landing-secondary" href="/classroom">
            {l("Open Classroom", "Abrir clase")}
          </a> : (session?.configured || sessionError || mode === "signin") &&
            <button type="button" className="landing-secondary" aria-haspopup="dialog" onClick={() => setMode("signin")}>
              {l("Sign in", "Iniciar sesión")}
            </button>
          }
        </div>
      </div>

      <QuickCheck />
    </section>

    <section className="landing-compare" aria-label={l("Typical AI chatbot vs MisconceptionAI", "Chatbot típico vs MisconceptionAI")}>
      <article className="card" style={{ borderColor: "#b44234", background: "#fdf6f5" }}>
        <small style={{ color: "#8c2c20", fontWeight: 700 }}>{l("Typical AI Chatbot", "Chatbot de IA típico")}</small>
        <h2 style={{ marginTop: 6 }}>{l("Dumps the answer immediately", "Entrega la respuesta al instante")}</h2>
        <p style={{ color: "#5e2a23" }}>
          {l(
            "“4(x + 3) = 28 → 4x + 12 = 28 → 4x = 16 → x = 4.” The student copies the final number, skips the missed distributive factor, and learns nothing.",
            "“4(x + 3) = 28 → 4x + 12 = 28 → 4x = 16 → x = 4.” El estudiante copia el resultado, omite el error distributivo y no aprende el concepto.",
          )}
        </p>
      </article>
      <article className="card" style={{ borderColor: "#1f5f46", background: "#edf7f1" }}>
        <small style={{ color: "#13412f", fontWeight: 700 }}>MisconceptionAI</small>
        <h2 style={{ marginTop: 6 }}>{l("Isolates Step 2 & teaches visually", "Aísla el Paso 2 y enseña visualmente")}</h2>
        <p style={{ color: "#1d4033" }}>
          {l(
            "Flags incomplete distribution at Step 2, shows the interactive Area Model visual bridge, asks a Socratic question without leaking the answer, and logs anonymous class telemetry.",
            "Detecta la distribución incompleta en el Paso 2, muestra el modelo de área interactivo, hace una pregunta socrática sin filtrar la respuesta y registra telemetría anónima de clase.",
          )}
        </p>
      </article>
    </section>

    <section className="landing-pillars" aria-label={l("Why hybrid AI", "Por qué IA híbrida")}>
      <article>
        <ShieldCheck aria-hidden="true" />
        <h2>{l("Zero-Cheating Pedagogy", "Pedagogía sin trampas")}</h2>
        <p>{l(
          "Correlation gates catch unrelated work, exact symbolic math verifies core algebra, and Socratic coaching guides reasoning instead of handing over answers.",
          "Los filtros de correlación detectan trabajo ajeno, el motor simbólico verifica el álgebra base y la guía socrática fomenta el razonamiento.",
        )}</p>
      </article>
      <article>
        <LockKeyhole aria-hidden="true" />
        <h2>{l("FERPA/COPPA Zero-PII Privacy", "Privacidad FERPA/COPPA sin datos personales")}</h2>
        <p>{l(
          "Keeps guest work off the database, strips metadata from photos, encrypts user API keys with AES-256-GCM, and logs only anonymized class-level misconception patterns.",
          "No guarda el trabajo de invitados, elimina metadatos de las fotos, cifra las claves API con AES-256-GCM y registra solo patrones anónimos de clase.",
        )}</p>
      </article>
      <article>
        <Sparkles aria-hidden="true" />
        <h2>{l("BKT Adaptive Mastery", "Dominio adaptativo BKT")}</h2>
        <p>{l(
          "Every fixed mistake hands off cleanly into Bayesian Knowledge Tracing practice calibrated to the exact misconception until mastery sticks.",
          "Cada error corregido enlaza con práctica adaptativa BKT calibrada al error exacto hasta consolidar el aprendizaje.",
        )}</p>
      </article>
    </section>

    <section className="landing-roles" aria-label={l("Who it’s for", "Para quién es")}>
      <div>
        <BookOpen aria-hidden="true" />
        <h2>{l("For students", "Para estudiantes")}</h2>
        <p>{l("Type or upload your work, see where your steps changed the math, and check your correction.", "Escribe o sube tu trabajo, encuentra el paso donde cambió el cálculo y comprueba tu corrección.")}</p>
        <div className="landing-role-links">
          <a href="/workspace">{l("Open worksheet checker", "Abrir el verificador")} <ArrowRight aria-hidden="true" /></a>
        </div>
      </div>
      <div>
        <GraduationCap aria-hidden="true" />
        <h2>{l("For teachers", "Para docentes")}</h2>
        <p>{l("Create classrooms, assign worksheets, and review the work students choose to turn in.", "Crea clases, asigna ejercicios y revisa el trabajo que los estudiantes decidan entregar.")}</p>
        <div className="landing-role-links">
          <a href="/teacher">{l("Explore class insights", "Ver resumen de la clase")} <ArrowRight aria-hidden="true" /></a>
          <a href="/review">{l("Try blind review", "Probar revisión a ciegas")}</a>
        </div>
      </div>
    </section>

    <section className="landing-help" id="help" aria-labelledby="landing-help-title">
      <h2 id="landing-help-title">{l("Help", "Ayuda")}</h2>
      <div>
        <details>
          <summary>{l("Do I need an account?", "¿Necesito una cuenta?")} <ChevronDown aria-hidden="true" /></summary>
          <p>{l("Use the worksheet checker as a guest. Sign in to join or manage classrooms or to save private work as a student.", "Usa el verificador como invitado. Inicia sesión para unirte a una clase, administrarla o guardar tu trabajo privado como estudiante.")}</p>
        </details>
        <details>
          <summary>{l("Who can see my classroom work?", "¿Quién puede ver mi trabajo de clase?")} <ChevronDown aria-hidden="true" /></summary>
          <p>{l("Teachers see the work you turn in to a classroom they own. Your drafts and independent work are private.", "Tus docentes ven el trabajo que entregas a su clase. Tus borradores y tu trabajo independiente son privados.")}</p>
        </details>
        <details>
          <summary>{l("What math topics are supported?", "¿Qué temas de matemáticas admite?")} <ChevronDown aria-hidden="true" /></summary>
          <p>{l("Exact symbolic checks cover arithmetic and one-variable linear equations across 17 core skills (distribution, fractions, negatives, exponents, decimals, percentages, ratios, mean, and rectangle area/perimeter). Anything beyond that—word problems, sequences, functions, quadratics, geometry, trigonometry, calculus, and statistics—routes automatically to Universal AI review.", "Las comprobaciones simbólicas exactas cubren aritmética y ecuaciones lineales de una variable en 17 habilidades clave (distribución, fracciones, negativos, potencias, decimales, porcentajes, razones, media y área/perímetro de rectángulos). Todo lo demás —problemas verbales, sucesiones, funciones, cuadráticas, geometría, trigonometría, cálculo y estadística— pasa automáticamente a la revisión universal con IA.")}</p>
        </details>
        <details>
          <summary>{l("Does it give away the final answer?", "¿Revela la respuesta final?")} <ChevronDown aria-hidden="true" /></summary>
          <p>{l("No. At the first step that breaks the math, you get a guiding question, optional hints, and an interactive model so you can write and check your own correction.", "No. En el primer paso con error recibes una pregunta guía, pistas opcionales y un modelo interactivo para escribir y comprobar tu propia corrección.")}</p>
        </details>
        <details>
          <summary>{l("How does it avoid AI hallucinations and answer-dumping?", "¿Cómo evita alucinaciones y dar respuestas directas?")} <ChevronDown aria-hidden="true" /></summary>
          <p>{l("Core algebra runs through a deterministic math engine instead of a language model, and its hints pass an allowlist that blocks digits and equations. When evidence is weak, the checker defers to a general prompt, and every review clearly badges whether it used exact symbolic verification or Universal AI review.", "El álgebra base se evalúa con un motor matemático determinista en lugar de un modelo de lenguaje, y sus pistas pasan un filtro que bloquea dígitos y ecuaciones. Si la evidencia es débil, el verificador usa una pregunta general y cada revisión indica claramente si usó verificación simbólica exacta o IA universal.")}</p>
        </details>
      </div>
    </section>

    <footer className="landing-footer">
      <strong>MisconceptionAI</strong>
      <div>
        {!session?.signedIn && session?.registration && <button type="button" className="landing-secondary" aria-haspopup="dialog" onClick={() => setMode("signup")}>
          {l("Create account", "Crear cuenta")}
        </button>}
        <a href="/compare">{l("Reasoning lab", "Laboratorio")}</a>
        <a href="/review">{l("Blind review", "Revisión a ciegas")}</a>
        <a href="/impact#privacy">{l("Privacy", "Privacidad")}</a>
        <a href="#help">{l("Help", "Ayuda")}</a>
      </div>
    </footer>

    <dialog ref={dialog} className="landing-dialog" aria-label={l("Classroom account", "Cuenta de Clase")}
      onCancel={(event) => { if (pending.current) event.preventDefault(); }}
      onClose={() => { setMode(null); setMessage(""); setError(""); }}>
      {mode && <>
        <button type="button" className="landing-close" aria-label={l("Close account form", "Cerrar formulario de cuenta")}
          disabled={busy} onClick={() => dialog.current?.close()}><X size={19} aria-hidden="true" /></button>
        {session?.configured && <AccountForm session={session} initialMode={mode} busy={busy} run={run} notice={setMessage}
          refresh={async () => { dialog.current?.close(); window.location.assign("/classroom"); }} />}
        {sessionError && <div className="landing-account-status">
          <h2>{l("Could not load sign-in", "No se pudo cargar el inicio de sesión")}</h2>
          <p role="alert">{l("Try again or use the worksheet checker as a guest.", "Inténtalo de nuevo o usa el verificador como invitado.")}</p>
          <div className="landing-account-actions">
            <button className="primary" type="button" onClick={() => void refreshAccount().catch(() => {})}>{l("Retry", "Reintentar")}</button>
            <a className="landing-secondary" href="/workspace">{l("Continue as a guest", "Continuar como invitado")}</a>
          </div>
        </div>}
        {session && !session.configured && <div className="landing-account-status">
          <h2 role="status">{l("Classroom sign-in is unavailable", "El inicio de sesión no está disponible")}</h2>
          <p>{l("You can still check your math as a guest.", "Puedes revisar tus cálculos como invitado.")}</p>
          <div className="landing-account-actions">
            <a className="primary" href="/workspace">{l("Continue as a guest", "Continuar como invitado")}</a>
          </div>
        </div>}
        {!session && !sessionError && <p className="landing-account-status" role="status">{l("Loading sign-in…", "Cargando el inicio de sesión…")}</p>}
        {error && <p className="landing-account-message learning-error" role="alert">{error}</p>}
        {message && <p className="landing-account-message" role="status">{message}</p>}
      </>}
    </dialog>
  </div>;
}
