"use client";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { z } from "zod";
import { previewMath } from "../lib/expression";
import { tokenizeRichText } from "../lib/rich-text";
import { inferSkillFromTopic } from "../lib/correlation";
import type { universalAnalysis, universalFollowUp } from "../lib/responses";
import { useLanguage } from "./locale";
import { MathLine } from "./shared";
import { VisualConceptBridge } from "./components/math/VisualConceptBridge";

type Analysis = z.infer<typeof universalAnalysis>;
type FollowUp = z.infer<typeof universalFollowUp>;
export type TutorMessage = {
  role: "student" | "tutor";
  text: string;
  status?: FollowUp["status"];
  nextQuestion?: string;
};

function safePreview(value: string): string | undefined {
  if (value.length > 80) return undefined;
  try {
    return previewMath(value) ?? undefined;
  } catch {
    return undefined;
  }
}

export function RichText({ text }: { text: string }) {
  const segments = tokenizeRichText(text);
  return (
    <>
      {segments.map((seg, i) => {
        if (seg.kind === "code") {
          const preview = safePreview(seg.value);
          if (preview) {
            return (
              <span key={i} className="inline-katex">
                <MathLine s={preview} />
              </span>
            );
          }
          return (
            <code key={i} className="inline-math">
              {seg.value}
            </code>
          );
        }
        if (seg.kind === "bold") return <strong key={i}>{seg.value}</strong>;
        return <span key={i}>{seg.value}</span>;
      })}
    </>
  );
}

export function UniversalFeedback({
  analysis,
  work,
  busy,
  onEdit,
  onAsk,
  history,
  notice,
  usedPhoto = false,
  pendingMessage,
  onRecheckLine,
  fixedBanner = null,
}: {
  analysis: Analysis;
  work: string[];
  busy: boolean;
  onEdit: () => void;
  onAsk: (message: string, onDone: (reply: FollowUp) => void) => void;
  history: TutorMessage[];
  notice: React.ReactNode;
  usedPhoto?: boolean;
  pendingMessage?: string;
  onRecheckLine?: (lineIndex: number, newText: string) => void;
  fixedBanner?: { topic: string; misconceptionId: string; summary: string } | null;
}) {
  const { l } = useLanguage();
  const [hintLevel, setHintLevel] = useState(0);
  const [lessonStepCount, setLessonStepCount] = useState(1);
  const [question, setQuestion] = useState("");
  const [openHints, setOpenHints] = useState<Set<number>>(() => new Set());
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimer = useRef<number | null>(null);
  const [inlineEdit, setInlineEdit] = useState("");

  useEffect(() => {
    setLessonStepCount(1);
    if (analysis.firstIssueLine >= 0 && analysis.firstIssueLine < work.length) {
      setInlineEdit(work[analysis.firstIssueLine]);
    } else {
      setInlineEdit("");
    }
  }, [analysis, work]);

  useEffect(() => () => {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
  }, []);

  async function copyStudyNotes() {
    const lines = [
      `MisconceptionAI — ${analysis.topic}`,
      "",
      l("Summary:", "Resumen:"),
      analysis.summary,
      "",
      l("Submitted work:", "Trabajo enviado:"),
      ...work.map((line, i) => `${i + 1}. ${line}`),
    ];
    if (analysis.findings.length) {
      lines.push("", l("Key findings:", "Hallazgos clave:"));
      for (const finding of analysis.findings) {
        lines.push(`- ${finding.label}: ${finding.explanation}`);
      }
    }
    lines.push("", l("Guiding question:", "Pregunta guía:"), analysis.guidingQuestion);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2500);
  }

  const starterPrompts = [
    {
      label: l("Explain why", "Explica por qué"),
      message: l(
        "Can you explain why the main issue here breaks the math?",
        "¿Puedes explicar por qué el error principal rompe las matemáticas?",
      ),
    },
    {
      label: l("Give me the first step", "Dame el primer paso"),
      message: l(
        "What is just the first step to fix or start this, without giving away the final answer?",
        "¿Cuál es solo el primer paso para corregirlo o empezarlo, sin dar la respuesta final?",
      ),
    },
    {
      label: l("Show a similar example", "Muestra un ejemplo similar"),
      message: l(
        "Can you walk through a short similar example with different numbers?",
        "¿Puedes mostrar un ejemplo breve similar con otros números?",
      ),
    },
  ];

  const effectiveStatus =
    analysis.correlation?.status === "unrelated" && analysis.status === "correct"
      ? "needs-work"
      : analysis.status;
  const statusMeta = {
    correct: {
      label: l("Looks solid", "Se ve correcto"),
      cls: "good",
      Icon: Check,
    },
    mistake: {
      label: l("Misconception spotted", "Error detectado"),
      cls: "bad",
      Icon: AlertCircle,
    },
    "needs-work": {
      label:
        analysis.correlation?.status === "unrelated"
          ? l("Unrelated to problem", "No coincide con el problema")
          : l("Needs a closer look", "Requiere revisión"),
      cls: "warn",
      Icon: HelpCircle,
    },
    unclear: {
      label: l("Let’s explore together", "Revisémoslo juntos"),
      cls: "warn",
      Icon: HelpCircle,
    },
  }[effectiveStatus];
  const StatusIcon = statusMeta.Icon;

  function toggleFindingHint(idx: number) {
    setOpenHints((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  function submitFollowUp(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    setQuestion("");
    onAsk(trimmed, () => {});
  }

  const lessonSteps = analysis.lessonSteps ?? [];
  const visibleLessonSteps = Math.min(lessonStepCount, lessonSteps.length);
  const inferred = inferSkillFromTopic(analysis.topic);
  const correlationLabel = analysis.correlation
    ? analysis.correlation.status === "aligned"
      ? l("Aligned", "Alineado")
      : analysis.correlation.status === "partially_aligned"
        ? l("Partially aligned", "Parcialmente alineado")
        : l("Unrelated", "No relacionado")
    : l("Reviewed", "Revisado");
  const issueLineIdx =
    onRecheckLine &&
    work.length > 0 &&
    analysis.firstIssueLine >= 0 &&
    analysis.firstIssueLine < work.length
      ? analysis.firstIssueLine
      : -1;

  return (
    <section
      className="card mt-5 universal-card"
      aria-labelledby="universal-feedback-heading"
    >
      {fixedBanner && (
        <div className="celebration-card" role="status">
          <div className="celebration-head">
            <Check aria-hidden="true" />
            <strong>{l("Misconception Fixed!", "¡Error conceptual corregido!")}</strong>
          </div>
          <p>{fixedBanner.summary}</p>
          <a
            className="primary"
            href={`/practice?misconceptionId=${encodeURIComponent(fixedBanner.misconceptionId)}&from=workspace&topic=${encodeURIComponent(fixedBanner.topic)}`}
          >
            {l("Lock In This Skill (2 Quick Adaptive Problems)", "Domina esta habilidad (2 problemas adaptativos)")}{" "}
            <ArrowRight aria-hidden="true" />
          </a>
        </div>
      )}
      <div className="universal-head">
        <div className="universal-badges">
          <span className="universal-topic">
            <Sparkles aria-hidden="true" />
            {analysis.topic}
          </span>
          <span className={`universal-status universal-status--${statusMeta.cls}`}>
            <StatusIcon aria-hidden="true" />
            {statusMeta.label}
          </span>
          {analysis.correlation?.status === "aligned" && (
            <span className="correlation-pill--aligned">
              <Check aria-hidden="true" />
              {l("Aligned with problem", "Alineado con el problema")}
            </span>
          )}
        </div>
        <h2 id="universal-feedback-heading" tabIndex={-1}>
          {l("AI math review", "Revisión matemática con IA")}
        </h2>
        {analysis.correlation && analysis.correlation.status !== "aligned" && (
          <div
            className={`correlation-banner correlation-banner--${
              analysis.correlation.status === "unrelated" ? "unrelated" : "partial"
            }`}
            role="status"
          >
            <strong>
              {analysis.correlation.status === "unrelated"
                ? l("Your work doesn’t match the uploaded problem", "Tu trabajo no coincide con el problema subido")
                : l("Your work only partially matches the problem", "Tu trabajo coincide parcialmente con el problema")}
            </strong>
            <p>
              <RichText text={analysis.correlation.reason} />
            </p>
            {analysis.correlation.suggestedStartHint && (
              <p className="correlation-hint">
                <b>{l("How to start:", "Cómo empezar:")}</b>{" "}
                <RichText text={analysis.correlation.suggestedStartHint} />
              </p>
            )}
            {analysis.correlation.missingTokens && analysis.correlation.missingTokens.length > 0 && (
              <div className="missing-tokens">
                <small>{l("Missing from your work:", "Falta en tu procedimiento:")}</small>
                <div className="missing-tokens-row">
                  {analysis.correlation.missingTokens.map((tok) => (
                    <code key={tok} className="inline-math">
                      {tok}
                    </code>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        <p className="universal-summary">
          <RichText text={analysis.summary} />
        </p>
      </div>

      {issueLineIdx >= 0 && onRecheckLine && (
        <div className="inline-steps-list" aria-label={l("Interactive step review", "Revisión interactiva de pasos")}>
          {work.map((stepText, i) => {
            if (i < issueLineIdx) {
              return (
                <div key={i} className="inline-step inline-step--ok">
                  <span className="inline-step-num">{i + 1}</span>
                  <span className="inline-step-text">{stepText}</span>
                  <Check aria-hidden="true" />
                </div>
              );
            }
            if (i === issueLineIdx) {
              return (
                <form
                  key={i}
                  className="inline-step inline-step--issue"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = inlineEdit.trim();
                    if (!trimmed || busy) return;
                    onRecheckLine(i, trimmed);
                  }}
                >
                  <span className="inline-step-num">{i + 1}</span>
                  <div className="inline-step-edit">
                    <label className="sr-only" htmlFor={`recheck-step-${i}`}>
                      {l(`Edit step ${i + 1}`, `Editar paso ${i + 1}`)}
                    </label>
                    <input
                      id={`recheck-step-${i}`}
                      value={inlineEdit}
                      maxLength={1200}
                      disabled={busy}
                      onChange={(e) => setInlineEdit(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="primary shrink-0"
                      disabled={busy || !inlineEdit.trim()}
                    >
                      {l(`Re-check Step ${i + 1}`, `Revisar paso ${i + 1}`)}
                    </button>
                  </div>
                </form>
              );
            }
            return (
              <div key={i} className="inline-step inline-step--paused">
                <span className="inline-step-num">{i + 1}</span>
                <span className="inline-step-text">{stepText}</span>
                <small>
                  {l(
                    `Paused until Step ${issueLineIdx + 1} is fixed`,
                    `En pausa hasta corregir el paso ${issueLineIdx + 1}`,
                  )}
                </small>
              </div>
            );
          })}
        </div>
      )}

      {analysis.findings.length > 0 && (
        <div className="universal-findings">
          {analysis.findings.map((finding, i) => {
            const lineIndex =
              typeof finding.line === "number" && finding.line >= 0 && finding.line < work.length
                ? finding.line
                : undefined;
            const hintOpen = openHints.has(i);
            return (
              <article
                key={`${finding.label}-${i}`}
                className={`universal-finding universal-finding--${finding.status}`}
              >
                <div className="universal-finding-head">
                  <strong>{finding.label}</strong>
                  {lineIndex !== undefined && (
                    <span className="universal-line-tag">
                      {l("Item", "Ítem")} {lineIndex + 1}
                    </span>
                  )}
                </div>
                <p>
                  <RichText text={finding.explanation} />
                </p>
                {finding.hint && (
                  <div className="universal-finding-hint">
                    <button
                      type="button"
                      className="universal-hint-toggle"
                      aria-expanded={hintOpen}
                      onClick={() => toggleFindingHint(i)}
                    >
                      <Lightbulb aria-hidden="true" />
                      {hintOpen
                        ? l("Hide hint", "Ocultar pista")
                        : l("Show hint", "Ver pista")}
                    </button>
                    {hintOpen && (
                      <p className="hint-line mt-2">
                        <RichText text={finding.hint} />
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {analysis.status !== "correct" && (
        <VisualConceptBridge
          topic={analysis.topic}
          misconceptionId={inferSkillFromTopic(analysis.topic).id}
          skill={inferSkillFromTopic(analysis.topic).skill}
        />
      )}

      {lessonSteps.length > 0 && (
        <section
          className="lesson-steps"
          aria-labelledby="lesson-steps-heading"
        >
          <div className="lesson-steps-head">
            <h3 id="lesson-steps-heading">
              <Sparkles aria-hidden="true" />
              {l("Step-by-step walkthrough", "Recorrido paso a paso")}
            </h3>
            <span className="lesson-steps-progress" aria-live="polite">
              {l("Step", "Paso")} {visibleLessonSteps} {l("of", "de")}{" "}
              {lessonSteps.length}
            </span>
          </div>
          <ol className="lesson-steps-list">
            {lessonSteps.slice(0, visibleLessonSteps).map((step, i) => (
              <li key={`${step.title}-${i}`} className="lesson-step">
                <div className="lesson-step-head">
                  <span className="lesson-step-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <strong>{step.title}</strong>
                </div>
                <p>
                  <RichText text={step.instruction} />
                </p>
                <div className="lesson-step-why">
                  <small>{l("Why this works", "Por qué funciona")}</small>
                  <p>
                    <RichText text={step.why} />
                  </p>
                </div>
                {step.checkQuestion && (
                  <button
                    type="button"
                    className="universal-hint-toggle lesson-step-ask"
                    disabled={busy}
                    onClick={() =>
                      onAsk(
                        l(
                          `On step ${i + 1} (${step.title}): ${step.checkQuestion} Can you help me think through this?`,
                          `En el paso ${i + 1} (${step.title}): ${step.checkQuestion} ¿Puedes ayudarme a pensarlo?`,
                        ),
                        () => {},
                      )
                    }
                  >
                    <MessageSquare aria-hidden="true" />
                    {l("Ask coach about this step", "Preguntar al tutor sobre este paso")}
                  </button>
                )}
              </li>
            ))}
          </ol>
          {visibleLessonSteps < lessonSteps.length && (
            <div className="lesson-step-controls">
              <button
                type="button"
                className="primary"
                onClick={() =>
                  setLessonStepCount((c) => Math.min(c + 1, lessonSteps.length))
                }
              >
                {l("Reveal next step", "Mostrar siguiente paso")}
              </button>
              <button
                type="button"
                onClick={() => setLessonStepCount(lessonSteps.length)}
              >
                {l("Show all steps", "Mostrar todos los pasos")}
              </button>
            </div>
          )}
        </section>
      )}

      <div className="universal-coach">
        <h3 className="feedback-question">
          <RichText text={analysis.guidingQuestion} />
        </h3>
        {analysis.hints.slice(0, hintLevel).map((h, i) => (
          <p className="hint-line" key={i}>
            {[
              l("Concept", "Concepto"),
              l("Strategy", "Estrategia"),
              l("Next move", "Siguiente paso"),
            ][i] ?? l("Hint", "Pista")}{" "}
            · <RichText text={h} />
          </p>
        ))}
        <div className="actions">
          {hintLevel < analysis.hints.length && (
            <button type="button" onClick={() => setHintLevel(hintLevel + 1)}>
              <Lightbulb aria-hidden="true" />
              {l("Hint", "Pista")} {hintLevel + 1} {l("of", "de")}{" "}
              {analysis.hints.length}
            </button>
          )}
          <button type="button" disabled={busy} onClick={onEdit}>
            {l("Edit work", "Editar trabajo")}
          </button>
          <button type="button" onClick={() => void copyStudyNotes()}>
            {copyState === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copyState === "copied"
              ? l("Copied!", "¡Copiado!")
              : copyState === "failed"
                ? l("Copy unavailable", "Copia no disponible")
                : l("Copy study notes", "Copiar apuntes")}
          </button>
        </div>
      </div>

      {analysis.relatedPractice && (
        <div className="universal-practice">
          <strong>{l("Try a similar problem", "Prueba un problema similar")}</strong>
          <p>
            <RichText text={analysis.relatedPractice} />
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onAsk(
                l(
                  "Let’s try that similar problem! Can you guide me on the first step?",
                  "¡Intentemos ese problema similar! ¿Puedes guiarme en el primer paso?",
                ),
                () => {},
              )
            }
          >
            {l("Try this problem", "Intentar este problema")}
          </button>
        </div>
      )}

      <div className="universal-thread" aria-live="polite">
        <h3>
          <MessageSquare aria-hidden="true" />
          {l("Ask a follow-up or test your fix", "Haz una pregunta o prueba tu corrección")}
        </h3>
        {(history.length > 0 || (busy && pendingMessage)) && (
          <div className="universal-messages">
            {history.map((turn, i) => (
              <div
                key={i}
                className={`universal-msg universal-msg--${turn.role}${
                  turn.status ? ` universal-msg--${turn.status}` : ""
                }`}
              >
                <small>
                  {turn.role === "student"
                    ? l("You", "Tú")
                    : l("AI coach", "Tutor IA")}
                </small>
                <p>
                  <RichText text={turn.text} />
                </p>
                {turn.nextQuestion && (
                  <p className="universal-next-q">
                    <RichText text={turn.nextQuestion} />
                  </p>
                )}
              </div>
            ))}
            {busy && pendingMessage && (
              <div className="universal-msg universal-msg--student">
                <small>{l("You", "Tú")}</small>
                <p>
                  <RichText text={pendingMessage} />
                </p>
              </div>
            )}
          </div>
        )}
        <div className="universal-starters" role="group" aria-label={l("Quick follow-up prompts", "Preguntas rápidas")}>
          {starterPrompts.map((starter) => (
            <button
              key={starter.label}
              type="button"
              className="universal-starter-chip"
              disabled={busy}
              onClick={() => onAsk(starter.message, () => {})}
            >
              {starter.label}
            </button>
          ))}
        </div>
        <form className="universal-followup-form" onSubmit={submitFollowUp}>
          <input
            aria-label={l("Follow-up question or revised step", "Pregunta o paso corregido")}
            placeholder={analysis.nextStepPrompt.replace(/`/g, "")}
            maxLength={1000}
            value={question}
            disabled={busy}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button className="primary shrink-0" disabled={busy || !question.trim()}>
            <Send aria-hidden="true" />
            {l("Send", "Enviar")}
          </button>
        </form>
      </div>

      <div className="workspace-status">{notice}</div>

      <details className="ai-check-details">
        <summary>
          <ShieldCheck aria-hidden="true" />
          {l("AI Check Details", "Detalles de verificación IA")}
        </summary>
        <div className="ai-check-grid">
          <span>
            <b>{l("Correlation:", "Correlación:")}</b> {correlationLabel}
          </span>
          <span>
            <b>{l("Guardrail:", "Protección:")}</b>{" "}
            {l("No Answer Leaked", "Sin respuesta revelada")}
          </span>
          <span>
            <b>{l("Misconception ID:", "ID de error:")}</b> <code>{inferred.id}</code>
          </span>
        </div>
      </details>

      <details className="explain">
        <summary>
          {l("How AI Reviewed This", "Cómo la IA revisó esto")}
        </summary>
        <p>
          {l(
            "Universal AI review · Any math topic. This work went outside single-variable exact symbolic checks, so an AI model reviewed your reasoning and generated Socratic hints. Always verify key arithmetic and formulas.",
            "Revisión universal con IA · Cualquier tema matemático. Este trabajo quedó fuera de las comprobaciones simbólicas exactas de una variable, por lo que un modelo de IA revisó tu razonamiento y generó pistas socráticas. Verifica siempre los cálculos y fórmulas clave.",
          )}
        </p>
        {usedPhoto && (
          <p>
            {l(
              "Both your uploaded photo (diagrams, graphs, and scratch work) and your confirmed transcription were reviewed together.",
              "Se revisaron juntos tanto tu foto subida (diagramas, gráficas y borrador) como tu transcripción confirmada.",
            )}
          </p>
        )}
        <p>
          {l(
            "Guest work is not stored in a database or used to train AI models.",
            "El trabajo de invitados no se guarda en una base de datos ni se usa para entrenar modelos de IA.",
          )}
        </p>
        <a href="/impact#evidence">
          {l("See how the checker is evaluated →", "Ver cómo se evalúa el verificador →")}
        </a>
      </details>
    </section>
  );
}
