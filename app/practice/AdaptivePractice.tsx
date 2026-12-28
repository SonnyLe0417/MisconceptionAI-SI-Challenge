"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lightbulb, Sparkles } from "lucide-react";
import { tier, update } from "../../lib/bkt";
import { inferSkillFromTopic } from "../../lib/correlation";
import { close, problem } from "../../lib/math";
import { skills } from "../../lib/taxonomy";
import { useLanguage } from "../locale";
import { MathLine } from "../MathRenderer";
import { VisualConceptBridge } from "../components/math/VisualConceptBridge";
import { emitLiveTelemetry } from "../../lib/live-telemetry";
import "../worksheet.css";

export default function AdaptivePractice({
  misconceptionId,
  topic,
}: {
  misconceptionId: string;
  topic: string;
}) {
  const { l, tr } = useLanguage();
  const { skill, id } = useMemo(
    () => inferSkillFromTopic(`${misconceptionId} ${topic}`),
    [misconceptionId, topic],
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [mastery, setMastery] = useState(0.55);
  const [problemMastery, setProblemMastery] = useState(0.55);
  const [answer, setAnswer] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | "retry" | null>(null);
  const [seed, setSeed] = useState(11);
  const [done, setDone] = useState(false);

  const skillMeta = skills[skill] ?? skills[4];
  const [latex, expected] = useMemo(
    () => problem(skill, problemMastery, seed + stepIndex * 7),
    [skill, problemMastery, seed, stepIndex],
  );

  function parseStudentNumber(raw: string): number | null {
    const cleaned = raw.trim().replace(/[−–]/g, "-");
    if (!cleaned) return null;
    if (/^-?\d+\s*\/\s*-?\d+$/.test(cleaned)) {
      const [num, den] = cleaned.split("/").map(Number);
      if (!den) return null;
      return num / den;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = parseStudentNumber(answer);
    if (numeric === null) {
      setFeedback("retry");
      return;
    }
    const ok = close(numeric, expected);
    setMastery((prev) => update(prev, ok));
    if (ok) {
      setFeedback("correct");
    } else {
      setFeedback("retry");
      setHintLevel((h) => Math.min(3, h + 1));
    }
  }

  function nextProblem() {
    if (stepIndex >= 1) {
      setDone(true);
      emitLiveTelemetry({
        classCode: "DEMO",
        skill,
        misconceptionId: id,
        resolved: true,
      });
      return;
    }
    setStepIndex(stepIndex + 1);
    setProblemMastery(mastery);
    setAnswer("");
    setHintLevel(0);
    setFeedback(null);
    setSeed((s) => s + 3);
  }

  const pct = Math.round(mastery * 100);
  const levelLabel = tier(mastery);
  const levelEsMap: Record<string, string> = {
    scaffolded: "con apoyo",
    standard: "estándar",
    challenge: "desafío",
    mastered: "dominado",
  };
  const localizedLevel = levelEsMap[levelLabel] ?? levelLabel;

  return (
    <div className="adaptive-practice-wrap">
      <a className="back-link" href="/workspace">
        <ArrowLeft aria-hidden="true" />
        {l("Back to workspace", "Volver al espacio de trabajo")}
      </a>

      <section className="card adaptive-practice-card mt-4">
        <div className="universal-badges">
          <span className="universal-topic">
            <Sparkles aria-hidden="true" />
            {tr(skillMeta[0])}
          </span>
          <span className="stage-pill">{id}</span>
          <span className="stage-pill">
            {l(`Difficulty: ${levelLabel}`, `Nivel: ${localizedLevel}`)}
          </span>
        </div>

        <h1 className="mt-4">
          {done
            ? l("Skill locked in!", "¡Habilidad reforzada!")
            : l(
                `Quick Adaptive Practice (${stepIndex + 1} of 2)`,
                `Práctica adaptativa rápida (${stepIndex + 1} de 2)`,
              )}
        </h1>

        <div className="worksheet-mastery">
          <label>
            <span>
              {l("Estimated mastery (BKT)", "Dominio estimado (BKT)")}
            </span>
            <meter min={0} max={1} value={mastery} />
            <b>{pct}%</b>
          </label>
        </div>

        {done ? (
          <div className="celebration-card mt-4" role="status">
            <div className="celebration-head">
              <Check aria-hidden="true" />
              <strong>
                {l(
                  "Great work completing both adaptive checks!",
                  "¡Excelente trabajo completando las dos comprobaciones!",
                )}
              </strong>
            </div>
            <p>
              {l(
                "You practiced this exact misconception with fresh numbers calibrated by Bayesian Knowledge Tracing.",
                "Practicaste este mismo error conceptual con valores nuevos calibrados mediante Bayesian Knowledge Tracing.",
              )}
            </p>
            <a className="primary" href="/workspace">
              {l("Check another problem", "Revisar otro problema")}{" "}
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        ) : (
          <div className="mt-4">
            <p className="feedback-question">
              {l(
                "Enter the missing number (fill in the square or evaluate):",
                "Escribe el número que falta (completa el recuadro o evalúa):",
              )}
            </p>
            <div className="adaptive-problem-box">
              <MathLine s={latex} />
            </div>

            <div className="mt-4">
              <VisualConceptBridge skill={skill} misconceptionId={id} />
            </div>

            {feedback !== "correct" ? (
              <form className="universal-followup-form mt-4" onSubmit={submit}>
                <input
                  aria-label={l("Your answer", "Tu respuesta")}
                  placeholder={l("Type a number or fraction…", "Escribe un número o fracción…")}
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    if (feedback === "retry") setFeedback(null);
                  }}
                />
                <button className="primary shrink-0" disabled={!answer.trim()}>
                  {l("Check answer", "Comprobar")}
                </button>
              </form>
            ) : (
              <div className="good valid-summary mt-4" role="status">
                <Check aria-hidden="true" />
                <p>
                  {l("Exact match! Nice reasoning.", "¡Correcto! Buen razonamiento.")}
                </p>
                <button type="button" className="primary" onClick={nextProblem}>
                  {stepIndex >= 1
                    ? l("Finish practice", "Terminar práctica")
                    : l("Next adaptive problem", "Siguiente problema")}{" "}
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
            )}

            {feedback === "retry" && (
              <p className="mt-3" role="status">
                {l(
                  "Not quite yet — try checking the hint below and adjusting your answer.",
                  "Aún no — revisa la pista de abajo y ajusta tu respuesta.",
                )}
              </p>
            )}

            <div className="mt-4">
              {skillMeta.slice(2, 2 + hintLevel).map((h, i) => (
                <p key={i} className="hint-line">
                  {tr(h)}
                </p>
              ))}
              {hintLevel < 3 && feedback !== "correct" && (
                <button
                  type="button"
                  className="universal-hint-toggle"
                  onClick={() => setHintLevel(hintLevel + 1)}
                >
                  <Lightbulb aria-hidden="true" />
                  {l("Hint", "Pista")} {hintLevel + 1} {l("of", "de")} 3
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
