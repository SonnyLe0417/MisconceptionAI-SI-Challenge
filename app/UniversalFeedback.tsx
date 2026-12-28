"use client";
import { useState } from "react";
import {
  AlertCircle,
  Check,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react";
import type { z } from "zod";
import type { universalAnalysis, universalFollowUp } from "../lib/responses";
import { useLanguage } from "./locale";

type Analysis = z.infer<typeof universalAnalysis>;
type FollowUp = z.infer<typeof universalFollowUp>;
export type TutorMessage = {
  role: "student" | "tutor";
  text: string;
  status?: FollowUp["status"];
  nextQuestion?: string;
};

export function UniversalFeedback({
  analysis,
  work,
  busy,
  onEdit,
  onAsk,
  history,
  notice,
}: {
  analysis: Analysis;
  work: string[];
  busy: boolean;
  onEdit: () => void;
  onAsk: (message: string, onDone: (reply: FollowUp) => void) => void;
  history: TutorMessage[];
  notice: React.ReactNode;
}) {
  const { l } = useLanguage();
  const [hintLevel, setHintLevel] = useState(0);
  const [question, setQuestion] = useState("");
  const [openHints, setOpenHints] = useState<Set<number>>(() => new Set());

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
      label: l("Needs a closer look", "Requiere revisión"),
      cls: "warn",
      Icon: HelpCircle,
    },
    unclear: {
      label: l("Let’s explore together", "Revisémoslo juntos"),
      cls: "warn",
      Icon: HelpCircle,
    },
  }[analysis.status];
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

  return (
    <section
      className="card mt-5 universal-card"
      aria-labelledby="universal-feedback-heading"
    >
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
        </div>
        <h2 id="universal-feedback-heading" tabIndex={-1}>
          {l("AI math review", "Revisión matemática con IA")}
        </h2>
        <p className="universal-summary">{analysis.summary}</p>
      </div>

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
                <p>{finding.explanation}</p>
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
                    {hintOpen && <p className="hint-line mt-2">{finding.hint}</p>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div className="universal-coach">
        <h3 className="feedback-question">{analysis.guidingQuestion}</h3>
        {analysis.hints.slice(0, hintLevel).map((h, i) => (
          <p className="hint-line" key={i}>
            {[
              l("Concept", "Concepto"),
              l("Strategy", "Estrategia"),
              l("Next move", "Siguiente paso"),
            ][i] ?? l("Hint", "Pista")}{" "}
            · {h}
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
        </div>
      </div>

      {analysis.relatedPractice && (
        <div className="universal-practice">
          <strong>{l("Try a similar problem", "Prueba un problema similar")}</strong>
          <p>{analysis.relatedPractice}</p>
        </div>
      )}

      <div className="universal-thread" aria-live="polite">
        <h3>
          <MessageSquare aria-hidden="true" />
          {l("Ask a follow-up or test your fix", "Haz una pregunta o prueba tu corrección")}
        </h3>
        {history.length > 0 && (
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
                <p>{turn.text}</p>
                {turn.nextQuestion && (
                  <p className="universal-next-q">{turn.nextQuestion}</p>
                )}
              </div>
            ))}
          </div>
        )}
        <form className="universal-followup-form" onSubmit={submitFollowUp}>
          <input
            aria-label={l("Follow-up question or revised step", "Pregunta o paso corregido")}
            placeholder={analysis.nextStepPrompt}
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

      <small className="universal-note">
        {l(
          "Universal AI mode handles any math topic — verify key numbers and steps carefully.",
          "El modo universal con IA cubre cualquier tema matemático; verifica los cálculos clave.",
        )}
      </small>
    </section>
  );
}
