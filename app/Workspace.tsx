"use client";
import type { Match } from "../lib/classifier";
import { previewMath } from "../lib/expression";
import { useLanguage } from "./locale";
import { tourEvent } from "../lib/tourEvent";
import { Tour, Explain, type Extracted } from "./Tour";
import { Activity, useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
import {
  Upload,
  Camera,
  Copy,
  ArrowRight,
  LockKeyhole,
  Lightbulb,
  Plus,
  Check,
  ChevronRight,
  FileUp,
  PencilLine,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  ListChecks,
  Type,
  X,
  FlaskConical,
} from "lucide-react";
import { samples, skills, tourSamples } from "../lib/taxonomy";
import { dataUrlToBlob, prepare, prepareLibraryCover } from "../lib/image";
import { MathLine, useApi } from "./shared";
import { Whiteboard, type WhiteboardProblem } from "./Whiteboard";
import { VisualHint } from "./VisualHint";
import { VisualConceptBridge } from "./components/math/VisualConceptBridge";
import { TopicPicker, FirstGuess } from "./TopicPicker";
import { sampleLines } from "../lib/topics";
import { classroomRequest } from "./classroom/client";
import { useAccount } from "./AccountState";
import { WorksheetPhoto } from "./WorksheetPhoto";
import { WorksheetEvidence, WorksheetPractice, worksheetRequest } from "./WorksheetTutor";
import { correctionResult, followUpResult, type Problem } from "../lib/worksheet";
import { checkWorksheetProblem } from "../lib/worksheet-check";
import { answerRound, initialWorksheetMastery, practiceRound, type PracticeRound } from "../lib/worksheet-practice";
import { RichText, UniversalFeedback, type TutorMessage } from "./UniversalFeedback";
import { looksOutsideExactMath } from "../lib/provider-shared";
import { inferSkillFromTopic } from "../lib/correlation";
import { emitLiveTelemetry } from "../lib/live-telemetry";
import { hintStartSchema, universalAnalysis, universalFollowUp, workedSolutionSchema } from "../lib/responses";
import { tier } from "../lib/bkt";
import type { z } from "zod";
import "./worksheet.css";
function StudentMath({ value }: { value: string }) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 100 || /[\r\n]/.test(trimmed)) return null;
  if (/[a-zA-Z]{2,}/.test(trimmed) && !/[=+\-*/^×÷−()\\]/.test(trimmed)) {
    return null;
  }
  const words = trimmed.match(/[a-zA-Z]{2,}/g) ?? [];
  if (words.length >= 2 && !/^(?:area|perimeter|mean|average|media|promedio|of|de|by|por)/i.test(words[0] ?? "")) {
    return null;
  }
  const preview = previewMath(value);
  if (preview) return <MathLine s={preview} />;
  return <span className="math-raw">{value}</span>;
}

const UNIVERSAL_SAMPLES = [
  {
    en: "Quadratics",
    es: "Cuadráticas",
    topicEn: "Factoring",
    topicEs: "Factorización",
    lines: ["x^2 + 5x + 6 = 0", "(x + 2)(x + 4) = 0", "x = -2 or x = -4"],
  },
  {
    en: "Sequences",
    es: "Sucesiones",
    topicEn: "Exponential",
    topicEs: "Exponencial",
    lines: [
      "Ants count: hour 1 = 2400, hour 2 = 1920, hour 3 = 1536. I found ratio 0.8, Figure 0 = 3000, f(x) = 3000(0.8^x), and graphed it as continuous.",
    ],
  },
  {
    en: "Calculus",
    es: "Cálculo",
    topicEn: "Derivatives",
    topicEs: "Derivadas",
    lines: ["f(x) = 3x^2 + 2x - 5", "f'(x) = 3x + 2"],
  },
  {
    en: "Geometry",
    es: "Geometría",
    topicEn: "Pythagorean Theorem",
    topicEs: "Teorema de Pitágoras",
    lines: [
      "Right triangle with legs a = 3 and b = 4. Find hypotenuse c.",
      "c = 3 + 4 = 7",
    ],
  },
];

const MATH_KEYS: { label: string; insert: string; offset?: number; en: string; es: string }[] = [
  { label: "×", insert: " × ", en: "Insert multiply", es: "Insertar multiplicación" },
  { label: "÷", insert: " ÷ ", en: "Insert divide", es: "Insertar división" },
  { label: "−", insert: " − ", en: "Insert minus", es: "Insertar menos" },
  { label: "/", insert: "/", en: "Insert fraction slash", es: "Insertar barra de fracción" },
  { label: "( )", insert: "()", offset: -1, en: "Insert parentheses", es: "Insertar paréntesis" },
  { label: "^", insert: "^", en: "Insert exponent", es: "Insertar exponente" },
  { label: "√", insert: "√()", offset: -1, en: "Insert square root", es: "Insertar raíz cuadrada" },
  { label: "| |", insert: "||", offset: -1, en: "Insert absolute value", es: "Insertar valor absoluto" },
  { label: "=", insert: " = ", en: "Insert equals", es: "Insertar igual" },
  { label: "%", insert: "%", en: "Insert percent", es: "Insertar porcentaje" },
];

function MathKeypad({
  onInsert,
  disabled = false,
}: {
  onInsert: (text: string, cursorOffset?: number) => void;
  disabled?: boolean;
}) {
  const { l } = useLanguage();
  return (
    <div
      className="math-keypad"
      role="toolbar"
      aria-label={l("Math symbols", "Símbolos matemáticos")}
    >
      {MATH_KEYS.map((key) => (
        <button
          key={key.label}
          type="button"
          disabled={disabled}
          aria-label={l(key.en, key.es)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(key.insert, key.offset)}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}

export default function Workspace() {
  const { es, l, tr } = useLanguage();
  const { session } = useAccount();
  const { demo, canScan, canTutor, judge, scope, run, cancel, busy: checking, notice, warn, accounts } = useApi(),
    file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    video = useRef<HTMLVideoElement>(null),
    media = useRef<MediaStream | null>(null),
    captureGeneration = useRef(0),
    revision = useRef(0);
  const [drawing, draw] = useState(false),
    [image, pic] = useState(""),
    [sample, pick] = useState(-1),
    [work, setWork] = useState<string[]>([]),
    [drag, hover] = useState(false),
    [result, show] = useState<{
      match?: Match;
      uncertain: boolean;
      taxonomyId: string;
      passed: boolean;
      id: string;
      index: number;
      skill: number;
      question: string;
      hints: string[];
    }>(),
    [level, hint] = useState(0),
    [fixed, success] = useState<boolean>(),
    [fix, type] = useState(""),
    [live, stream] = useState(false);
  const [scan, extracted] = useState<(Extracted | null)[]>([]);
  const [universalResult, setUniversalResult] = useState<z.infer<typeof universalAnalysis>>();
  const [tutorHistory, setTutorHistory] = useState<TutorMessage[]>([]);
  const [pendingFollowUp, setPendingFollowUp] = useState<string>();
  const [scanMeta, setScanMeta] = useState<{ topic?: string; kind?: "steps" | "problem" }>();
  const [guidedStage, setGuidedStage] = useState<null | "confirm" | "solve">(null);
  const [detectedQuestions, setDetectedQuestions] = useState<{ number: number; text: string }[]>([]);
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState<number | null>(null);
  const [problemDraft, setProblemDraft] = useState("");
  const [confirmedProblem, setConfirmedProblem] = useState("");
  const [scratchpad, setScratchpad] = useState("");
  const [imageType, setImageType] = useState<"problem_only" | "problem_with_work">("problem_only");
  const [uploadedWorkDraft, setUploadedWorkDraft] = useState("");
  const [startScaffold, setStartScaffold] = useState<z.infer<typeof hintStartSchema> | null>(null);
  const [workedSolution, setWorkedSolution] = useState<z.infer<typeof workedSolutionSchema> | null>(null);
  const [showWorkedSolution, setShowWorkedSolution] = useState(true);
  const [hadPriorErrorTopic, setHadPriorErrorTopic] = useState<string | null>(null);
  const [fixedBanner, setFixedBanner] = useState<{ topic: string; misconceptionId: string; summary: string } | null>(null);
  const [showOriginalPhoto, setShowOriginalPhoto] = useState(false);
  const [solveWithBoard, setSolveWithBoard] = useState(false);
  const scratchpadRef = useRef<HTMLTextAreaElement>(null);
  const pendingScratchCursor = useRef<number | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [worksheetPhoto, setWorksheetPhoto] = useState<number>();
  const [boardProblem, setBoardProblem] = useState<WhiteboardProblem | null>(null);
  const [savingCopy, setSavingCopy] = useState(false);
  const [practice, setPractice] = useState<z.infer<typeof correctionResult>["followUp"]>();
  const [attempt, setAttempt] = useState<z.infer<typeof followUpResult>>();
  const [practiceBusy, setPracticeBusy] = useState(false);
  const [guess, setGuess] = useState<number>();
  const [sampleSpanish, setSampleSpanish] = useState(false);
  const prepared = sampleLines(sample, sampleSpanish);
  const practiceRequest = useRef<AbortController | null>(null);
  const feedbackHeading = useRef<HTMLHeadingElement>(null);
  const analysisHeading = useRef<HTMLHeadingElement>(null);
  const practiceArea = useRef<HTMLDivElement>(null);
  const activeStepRef = useRef(0);
  const stepInputRefs = useRef<(HTMLInputElement | HTMLTextAreaElement | null)[]>([]);
  const fixInputRef = useRef<HTMLInputElement>(null);
  const pendingCursorRef = useRef<{ kind: "step" | "fix"; index: number; pos: number } | null>(null);
  const guestExercises = useRef(new Map<string, PracticeRound>());
  const [round, setRound] = useState<PracticeRound>();
  const guestMastery = useRef(new Map<number, number>());
  const copyPending = useRef(false);
  const [notesCopied, setNotesCopied] = useState<"idle" | "copied" | "failed">("idle");
  const notesCopyTimer = useRef<number | null>(null);
  const busy = preparing || checking;
  const hasAnyStepText = work.some((line) => line.trim().length > 0);
  const isUneditedSample = Boolean(
    prepared &&
      work.length === prepared.length &&
      work.every((line, i) => line === prepared[i]),
  );
  const willUseUniversal = Boolean(
    canTutor && !judge && !isUneditedSample && hasAnyStepText && looksOutsideExactMath(work),
  );
  const worksheet = useMemo<Problem>(() => ({
    label: "", kind: "single", lines: work.map(math => ({ math, unreadable: false })),
  }), [work]);
  const finding = useMemo(() => result && result.index >= 0 ? checkWorksheetProblem(worksheet) : undefined, [result, worksheet]);
  const mistake = finding?.status === "mistake" && finding.index === result?.index ? finding : undefined;
  const inferredSkill = mistake?.diagnosis.certainty === "supported" && !result?.uncertain && result?.skill === mistake.diagnosis.skill
    ? mistake.diagnosis.skill : undefined;
  const persistentPractice = !judge && sample < 0 && session?.profile?.role === "student" && !session.profile.deleting;
  const practiceKey = mistake && JSON.stringify(work.slice(0, mistake.index + 1).map(line => previewMath(line) ?? line.trim()));

  useEffect(() => () => {
    practiceRequest.current?.abort();
    if (notesCopyTimer.current !== null) window.clearTimeout(notesCopyTimer.current);
  }, []);

  async function copyExactNotes() {
    if (!result || result.index < 0) return;
    const label =
      inferredSkill === undefined
        ? l("Cause uncertain", "Causa incierta")
        : tr(skills[inferredSkill][0]);
    const text = [
      `MisconceptionAI — ${label}`,
      "",
      l("Steps:", "Pasos:"),
      ...work.map((line, i) => `${i + 1}. ${line}`),
      "",
      `${l("First mistake:", "Primer error:")} ${l("Step", "Paso")} ${result.index + 1}`,
      ...(fixed && fix.trim()
        ? [`${l("Verified correction:", "Corrección verificada:")} ${fix}`]
        : []),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setNotesCopied("copied");
    } catch {
      setNotesCopied("failed");
    }
    if (notesCopyTimer.current !== null) window.clearTimeout(notesCopyTimer.current);
    notesCopyTimer.current = window.setTimeout(() => setNotesCopied("idle"), 2500);
  }

  function invalidateReview() {
    setGuess(undefined);
    const version = ++revision.current;
    cancel();
    setPreparing(false);
    setConfirmed(false);
    show(undefined);
    setUniversalResult(undefined);
    setTutorHistory([]);
    setPendingFollowUp(undefined);
    hint(0);
    type("");
    success(undefined);
    practiceRequest.current?.abort();
    practiceRequest.current = null;
    setPracticeBusy(false);
    setAttempt(undefined);
    setPractice(undefined);
    setRound(undefined);
    if (judge) tourEvent(-1);
    return version;
  }

  async function runPractice<T>(schema: z.ZodType<T>, data: object, accept: (value: T) => void) {
    if (practiceRequest.current) return;
    const controller = new AbortController();
    practiceRequest.current = controller;
    setPracticeBusy(true);
    warn("");
    try {
      const response = await worksheetRequest(schema, { ...data, problem: worksheet }, controller.signal);
      if (!controller.signal.aborted) accept(response);
    } catch (error) {
      if (!controller.signal.aborted) warn(error instanceof Error ? error.message : l("Try again.", "Inténtalo de nuevo."));
    } finally {
      if (!controller.signal.aborted) {
        practiceRequest.current = null;
        setPracticeBusy(false);
      }
    }
  }

  function startPractice() {
    if (!mistake || inferredSkill === undefined || !practiceKey) return;
    if (persistentPractice) {
      void runPractice(correctionResult, { action: "correct", fix }, response => setPractice(response.followUp));
      return;
    }
    const guest = guestExercises.current.get(practiceKey) ??
      practiceRound(mistake, guestMastery.current.get(inferredSkill) ?? initialWorksheetMastery);
    if (guest) presentRound(practiceKey, guest);
  }

  function presentRound(key: string, next: PracticeRound) {
    guestExercises.current.set(key, next);
    setRound(next);
    setPractice(next.exercise);
    setAttempt(next.status ? { status: next.status, mastery: next.first ? next.mastery : undefined } : undefined);
  }

  function nextPractice() {
    if (!round || !mistake || !practiceKey || persistentPractice) return;
    const next = practiceRound(mistake, round.mastery, round);
    if (!next) return;
    presentRound(practiceKey, next);
    requestAnimationFrame(() => practiceArea.current?.querySelector<HTMLInputElement>(".worksheet-follow-up input")?.focus());
  }

  function checkPractice(answer: string) {
    if (inferredSkill === undefined || !practiceKey) return;
    if (persistentPractice) {
      void runPractice(followUpResult, { action: "follow-up", answer }, response =>
        setAttempt(previous => ({ ...response, mastery: response.mastery ?? previous?.mastery })),
      );
      return;
    }
    if (!round) return;
    const next = answerRound(round, answer);
    if (!round.first && next.first) guestMastery.current.set(inferredSkill, next.mastery);
    if (judge && next.first && next.previousPrompts.length === 0) {
      const outcome = next.first === "correct" ? "first" : next.status === "correct" ? "recovered" : "retry";
      tourEvent(inferredSkill, true, outcome);
    }
    presentRound(practiceKey, next);
  }

  function editSteps(lines: string[]) {
    invalidateReview();
    setWork(lines);
  }

  useLayoutEffect(() => {
    const pending = pendingCursorRef.current;
    if (!pending) return;
    pendingCursorRef.current = null;
    const el = pending.kind === "step" ? stepInputRefs.current[pending.index] : fixInputRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(pending.pos, pending.pos);
  }, [work, fix]);

  function insertIntoStep(token: string, cursorOffset = 0) {
    if (busy || !work.length) return;
    const targetIndex = Math.min(Math.max(0, activeStepRef.current), work.length - 1);
    const input = stepInputRefs.current[targetIndex];
    const current = work[targetIndex] ?? "";
    const start = input?.selectionStart ?? current.length;
    const end = input?.selectionEnd ?? start;
    const next = current.slice(0, start) + token + current.slice(end);
    if (next.length > 1200) return;
    pendingCursorRef.current = {
      kind: "step",
      index: targetIndex,
      pos: start + token.length + cursorOffset,
    };
    editSteps(work.map((line, j) => (j === targetIndex ? next : line)));
  }

  function insertIntoFix(token: string, cursorOffset = 0) {
    if (busy) return;
    const input = fixInputRef.current;
    const start = input?.selectionStart ?? fix.length;
    const end = input?.selectionEnd ?? start;
    const next = fix.slice(0, start) + token + fix.slice(end);
    if (next.length > 200) return;
    pendingCursorRef.current = {
      kind: "fix",
      index: 0,
      pos: start + token.length + cursorOffset,
    };
    cancel();
    type(next);
    success(undefined);
  }

  function chooseTopic(topic: number) {
    const selection = tourSamples.length + topic;
    stop();
    pick(selection);
    setSampleSpanish(es);
    editSteps(sampleLines(selection, es));
    requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>(".review-title");
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:"start"});
    });
  }

  function runUniversalTutor(lines: string[]) {
    const photo = image.startsWith("data:image/jpeg;base64,") ? image : undefined;
    run(
      "tutor",
      {
        work: [...lines],
        language: es ? "es" : "en",
        ...(photo ? { image: photo } : {}),
      },
      (r) => {
        setUniversalResult(r);
        setTutorHistory([]);
        setPendingFollowUp(undefined);
        requestAnimationFrame(() => {
          const el = document.getElementById("universal-feedback-heading");
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: "start" });
        });
      },
    );
  }

  function askUniversalFollowUp(
    message: string,
    onDone: (reply: z.infer<typeof universalFollowUp>) => void,
  ) {
    if (!universalResult) return;
    const priorHistory = tutorHistory
      .map((turn) => ({ role: turn.role, text: turn.text }))
      .slice(-6);
    setPendingFollowUp(message);
    run(
      "tutor-followup",
      {
        work: [...work],
        summary: universalResult.summary,
        message,
        history: priorHistory,
        language: es ? "es" : "en",
      },
      (reply) => {
        setPendingFollowUp(undefined);
        setTutorHistory((prev) => [
          ...prev,
          { role: "student", text: message },
          {
            role: "tutor",
            text: reply.reply,
            status: reply.status,
            nextQuestion: reply.nextQuestion,
          },
        ]);
        onDone(reply);
      },
      () => {
        setPendingFollowUp(undefined);
        return false;
      },
    );
  }

  function checkSteps() {
    if (busy || !work.length || work.some(line => !line.trim())) return;
    if (image) setConfirmed(true);
    if (canTutor && !judge && !isUneditedSample && looksOutsideExactMath(work)) {
      runUniversalTutor(work);
      return;
    }
    run(
      "diagnose",
      { work: [...work], ...(prepared && { classCode: "DEMO" }) },
      (r) => {
        if (judge) tourEvent(r.index < 0 || r.uncertain ? -1 : r.skill);
        else if (r.index >= 0) {
          emitLiveTelemetry({
            classCode: "DEMO",
            skill: r.skill,
            misconceptionId: r.taxonomyId,
            resolved: false,
          });
        }
        show(r);
      },
      (status) => {
        if (status === 422 && canTutor && !judge && !isUneditedSample) {
          runUniversalTutor(work);
          return true;
        }
        return false;
      },
    );
  }

  async function savePrivateCopy() {
    if (copyPending.current || judge || busy || (image && !confirmed)) return;
    const version = revision.current;
    const lines = work.map((line, i) => fixed && i === result?.index ? fix : line).map((line) => line.trim()).filter(Boolean);
    copyPending.current = true;
    setSavingCopy(true);
    warn("");
    try {
      const account = await classroomRequest<{ profile?: { role: string } }>();
      if (revision.current !== version) return;
      if (account.profile?.role !== "student") {
        warn(l("Use Classroom to sign in as a student, then save a private copy here.", "Inicia sesión como estudiante en Clase y luego guarda una copia privada aquí."));
        return;
      }
      const cover = image ? await prepareLibraryCover(image) : undefined;
      if (revision.current !== version) return;
      await classroomRequest("independent", { title: l("Independent worksheet", "Hoja independiente"), lines, cover });
      if (revision.current === version) location.assign("/library");
    } catch (error) {
      if (revision.current === version)
        warn(
          error instanceof Error
            ? error.message
            : l(
                "Could not save your private worksheet.",
                "No se pudo guardar tu hoja privada.",
              ),
        );
    } finally {
      copyPending.current = false;
      setSavingCopy(false);
    }
  }
  useEffect(() => {
    if (judge) {
      tourEvent(-1);
      pick(0);
      setWork(samples[0].slice(2));
    }
  }, [judge]);
  useEffect(() => {
    function release() {
      captureGeneration.current++;
      media.current?.getTracks().forEach((track) => track.stop());
      media.current = null;
    }
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
    };
  }, []);
  useLayoutEffect(() => {
    const pos = pendingScratchCursor.current;
    if (pos === null || !scratchpadRef.current) return;
    pendingScratchCursor.current = null;
    scratchpadRef.current.focus();
    scratchpadRef.current.setSelectionRange(pos, pos);
  }, [scratchpad]);

  useLayoutEffect(() => {
    const el = scratchpadRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(140, el.scrollHeight)}px`;
  }, [scratchpad, guidedStage, solveWithBoard]);

  function insertIntoScratchpad(token: string, cursorOffset = 0) {
    if (busy) return;
    const el = scratchpadRef.current;
    const start = el?.selectionStart ?? scratchpad.length;
    const end = el?.selectionEnd ?? start;
    const next = scratchpad.slice(0, start) + token + scratchpad.slice(end);
    if (next.length > 4000) return;
    pendingScratchCursor.current = start + token.length + cursorOffset;
    setScratchpad(next);
  }

  function transcribeImage(url: string) {
    run("transcribe", { image: url }, (r) => {
      extracted(r.lines);
      setScanMeta(r.topic || r.kind ? { topic: r.topic, kind: r.kind } : undefined);
      setImageType(r.imageType === "problem_with_work" ? "problem_with_work" : "problem_only");
      const uploadedAttempt = (r.studentSteps ?? []).map((s) => s.trim()).filter(Boolean);
      setUploadedWorkDraft(uploadedAttempt.join("\n"));
      const questions = r.questions ?? [];
      setDetectedQuestions(questions);
      if (questions.length >= 2) {
        setSelectedQuestionIdx(0);
        setProblemDraft(questions[0].text);
      } else {
        setSelectedQuestionIdx(null);
        const joined =
          r.imageType === "problem_with_work" && r.problemText?.trim()
            ? r.problemText.trim()
            : r.lines.map((l) => l.latex.trim()).filter(Boolean).join("\n");
        setProblemDraft(joined);
        if (!joined) {
          warn(
            l(
              "No problem text was detected. Try rotating or replacing the photo, or type the problem below.",
              "No se detectó texto del problema. Intenta girar o cambiar la foto, o escribe el problema abajo.",
            ),
          );
        }
      }
    });
  }

  function requestStartHint() {
    if (!confirmedProblem.trim() || busy) return;
    run(
      "hint-start",
      { confirmedProblem: confirmedProblem.trim(), language: es ? "es" : "en" },
      (r) => setStartScaffold(r),
    );
  }

  function requestWorkedSolution(problemText?: string) {
    const target = (problemText ?? confirmedProblem).trim();
    if (!target) return;
    run(
      "solve-first",
      { confirmedProblem: target, language: es ? "es" : "en" },
      (r) => {
        setWorkedSolution(r);
        setShowWorkedSolution(true);
      },
    );
  }

  function runCheckSteps(overrideLines?: string[], overrideProblem?: string) {
    const activeProblem = (overrideProblem ?? confirmedProblem).trim();
    const lines = (
      overrideLines ??
      scratchpad
        .split(/\r\n?|\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    ).slice(0, 20);
    if (!activeProblem || !lines.length || busy) return;
    setWork(lines);
    setFixedBanner(null);
    const photo = image.startsWith("data:image/jpeg;base64,") ? image : undefined;
    run(
      "check-steps",
      {
        confirmedProblem: activeProblem,
        studentWork: lines,
        language: es ? "es" : "en",
        ...(photo ? { image: photo } : {}),
      },
      (r) => {
        const isIssue =
          r.status === "mistake" ||
          r.status === "needs-work" ||
          r.correlation?.status === "unrelated";
        if (isIssue) {
          setHadPriorErrorTopic(r.topic);
          setFixedBanner(null);
          const inferred = inferSkillFromTopic(r.topic);
          emitLiveTelemetry({
            classCode: "DEMO",
            skill: inferred.skill,
            misconceptionId: inferred.id,
            resolved: false,
          });
        } else if (r.status === "correct" && hadPriorErrorTopic) {
          const inferred = inferSkillFromTopic(hadPriorErrorTopic);
          emitLiveTelemetry({
            classCode: "DEMO",
            skill: inferred.skill,
            misconceptionId: inferred.id,
            resolved: true,
          });
          setFixedBanner({
            topic: hadPriorErrorTopic,
            misconceptionId: inferred.id,
            summary: l(
              `You caught and fixed your reasoning on ${hadPriorErrorTopic}. Practicing two quick adaptive problems helps lock it in.`,
              `Detectaste y corregiste tu razonamiento en ${hadPriorErrorTopic}. Practicar dos problemas rápidos ayuda a fijar la habilidad.`,
            ),
          });
        }
        setUniversalResult(r);
        setTutorHistory([]);
        setPendingFollowUp(undefined);
        requestAnimationFrame(() => {
          const el = document.getElementById("universal-feedback-heading");
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: "start" });
        });
      },
    );
  }

  function recheckLine(lineIndex: number, newText: string) {
    const lines = scratchpad
      .split(/\r\n?|\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lineIndex < 0 || lineIndex >= lines.length) return;
    lines[lineIndex] = newText;
    setScratchpad(lines.join("\n"));
    runCheckSteps(lines);
  }

  function scanImage(url: string) {
    run("scan", { image: url }, (r) => {
      extracted(r.lines);
      setScanMeta(r.topic || r.kind ? { topic: r.topic, kind: r.kind } : undefined);
      if (r.lines.length) {
        setWork(r.lines.map((line: { latex: string }) => line.latex));
      } else {
        setWork(["", ""]);
        warn(
          l(
            "No math lines were detected in this photo. Try rotating or replacing the image, or type your steps below.",
            "No se detectaron pasos matemáticos en esta foto. Intenta girar o cambiar la imagen, o escribe tus pasos abajo.",
          ),
        );
      }
    });
  }
  async function load(source?: File | string, rotate = false, whiteboard = false) {
    if (!source) return;
    stop();
    const version = invalidateReview();
    setPreparing(true);
    try {
      if (typeof source === "string" && !source.startsWith("data:image/"))
        throw Error(
          l(
            "Choose a JPG, PNG, or WebP image up to 10 MB.",
            "Elige una imagen JPG, PNG o WebP de hasta 10 MB.",
          ),
        );
      const f = typeof source === "string"
        ? new File([dataUrlToBlob(source)], "worksheet.jpg", { type: "image/jpeg" })
        : source;
      const grouped = !whiteboard && !judge && !!session?.signedIn && !!session.profile && !session.profile.deleting;
      const url = await prepare(f, rotate, grouped ? 2400 : 1500);
      if (version !== revision.current) return;
      pic(url);
      // Rotation adjusts the reference photo without replacing the student's draft.
      if (rotate) return;
      setWorksheetPhoto(grouped ? version : undefined);
      setBoardProblem(null);
      pick(-1);
      extracted([]);
      setScanMeta(undefined);
      if ((canScan || canTutor) && !judge && !grouped && !whiteboard && scope === "demo") {
        setGuidedStage("confirm");
        setConfirmedProblem("");
        setProblemDraft("");
        setDetectedQuestions([]);
        setSelectedQuestionIdx(null);
        setScratchpad("");
        setImageType("problem_only");
        setUploadedWorkDraft("");
        setStartScaffold(null);
        setWorkedSolution(null);
        setShowWorkedSolution(true);
        setHadPriorErrorTopic(null);
        setFixedBanner(null);
        setShowOriginalPhoto(false);
        setSolveWithBoard(false);
        setWork([]);
        transcribeImage(url);
      } else {
        setGuidedStage(null);
        setWork(["", ""]);
        if (canScan && !grouped) scanImage(url);
      }
    } catch (error) {
      if (version === revision.current)
        warn(
          error instanceof Error && error.message
            ? error.message
            : l(
                "Could not read this image. Choose a JPG, PNG, or WebP photo up to 10 MB.",
                "No se pudo leer esta imagen. Elige una foto JPG, PNG o WebP de hasta 10 MB.",
              ),
        );
    } finally {
      if (version === revision.current) setPreparing(false);
    }
  }
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (work.length || drawing || worksheetPhoto !== undefined || guidedStage !== null) return;
    function onPaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const pasted = item.getAsFile();
          if (pasted) {
            event.preventDefault();
            void loadRef.current(pasted);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [work.length, drawing, worksheetPhoto, guidedStage]);
  async function capture() {
    if (matchMedia("(pointer:coarse)").matches || !navigator.mediaDevices?.getUserMedia)
      return camera.current?.click();
    stop();
    const generation = captureGeneration.current;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: true });
      if (generation !== captureGeneration.current || !video.current) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      media.current = next;
      video.current.srcObject = next;
      stream(true);
    } catch {
      if (generation === captureGeneration.current)
        warn(
          l(
            "Camera unavailable. Allow camera access or upload a photo.",
            "Cámara no disponible. Permite el acceso a la cámara o sube una foto.",
          ),
        );
    }
  }
  function stop() {
    captureGeneration.current++;
    media.current?.getTracks().forEach((track) => track.stop());
    media.current = null;
    if (video.current) video.current.srcObject = null;
    stream(false);
  }
  const statusBanner = preparing ? (
    <p role="status">{l("Preparing image…", "Preparando imagen…")}</p>
  ) : null;
  const idx = result?.index ?? -2;
  function focusFeedback() {
    feedbackHeading.current?.focus({ preventScroll: true });
    feedbackHeading.current?.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    if (!result) return;
    // Keep the first unchecked step and its context in view after the editor
    // collapses, especially when the photo takes up a full mobile viewport.
    const destination = fixed ? practiceArea.current : analysisHeading.current;
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView({ block: "nearest" });
  }, [result, fixed === true]);
  function resume() {
    editSteps(fixed ? work.map((line, i) => (i === idx ? fix : line)) : work);
    requestAnimationFrame(() => {
      const inputs = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".line input, .line textarea");
      inputs[
        Math.min(inputs.length - 1, Math.max(0, idx + (fixed ? 1 : 0)))
      ]?.focus();
    });
  }
  function pasteSteps(
    event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    i: number,
  ) {
    const text = event.clipboardData.getData("text");
    if (!/[\r\n]/.test(text)) return;
    event.preventDefault();
    const lines = text
      .split(/\r\n?|\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) return;
    let end = i + 1;
    while (end < work.length && end < i + lines.length && !work[end].trim())
      end++;
    const updated = [...work.slice(0, i), ...lines, ...work.slice(end)];
    if (updated.length > 20 || lines.some((s) => s.length > 1200)) {
      warn(
        l(
          "Paste up to 20 items, with at most 1,200 characters per item.",
          "Pega hasta 20 ítems de 1.200 caracteres como máximo.",
        ),
      );
      return;
    }
    editSteps(updated);
    if (scan.length) extracted([...scan.slice(0, i), ...lines.map(() => null), ...scan.slice(end)]);
  }
  return (
    <>
      {judge && (
        <Tour step={result ? 2 : 1} outcome={idx === -1 ? "valid" : fixed ? "corrected" : "review"}>
          {result && idx >= 0 && !fixed ? (
            <button type="button" className="primary" onClick={focusFeedback}>
              {l("Explore feedback", "Explorar pistas")} <ArrowRight />
            </button>
          ) : result ? (
            <a className="primary" href="/teacher?judge=1">
              {l("Open class report", "Abrir informe de clase")} <ArrowRight />
            </a>
          ) : (
            <button
              className="primary"
              disabled={busy || !work.length || work.some((v) => !v.trim())}
              onClick={checkSteps}
            >
              {l("Check sample", "Revisar muestra")} <ArrowRight />
            </button>
          )}
        </Tour>
      )}
      <input
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif"
        ref={file}
        onChange={(e) => {
          const image = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          void load(image);
        }}
      />
      <input
        hidden
        type="file"
        accept="image/*"
        capture="environment"
        ref={camera}
        onChange={(e) => {
          const image = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          void load(image);
        }}
      />
      <div hidden={!live}>
        <video muted autoPlay playsInline ref={video} />
        <button
          onClick={() => {
            const v = video.current;
            if (!v || !v.videoWidth || !v.videoHeight) return;
            const c = document.createElement("canvas");
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext("2d");
            if (!ctx) return;
            ctx.drawImage(v, 0, 0);
            stop();
            const generation = captureGeneration.current;
            c.toBlob((blob) => {
              if (blob && generation === captureGeneration.current)
                void load(new File([blob], "photo.jpg", { type: blob.type }));
            }, "image/jpeg");
          }}
        >
          {l("Take photo", "Tomar foto")}
        </button>
        <button onClick={stop}>{l("Cancel", "Cancelar")}</button>
      </div>
      {worksheetPhoto !== undefined && image ? (
        <>
          <div className="workspace-status">{statusBanner}{notice}</div>
          <WorksheetPhoto
            key={worksheetPhoto}
            image={image}
            replace={() => file.current?.click()}
            retake={() => void capture()}
            student={session?.profile?.role === "student"}
            onUseGuidedTutor={(photo) => {
              setWorksheetPhoto(undefined);
              pic(photo);
              setBoardProblem(null);
              pick(-1);
              extracted([]);
              setScanMeta(undefined);
              setGuidedStage("confirm");
              setConfirmedProblem("");
              setProblemDraft("");
              setDetectedQuestions([]);
              setSelectedQuestionIdx(null);
              setScratchpad("");
              setImageType("problem_only");
              setUploadedWorkDraft("");
              setStartScaffold(null);
              setWorkedSolution(null);
              setShowWorkedSolution(true);
              setHadPriorErrorTopic(null);
              setFixedBanner(null);
              setShowOriginalPhoto(false);
              setSolveWithBoard(false);
              setWork([]);
              transcribeImage(photo);
            }}
          />
        </>
      ) : guidedStage === "confirm" && image ? (
        <>
          <button type="button" onClick={() => location.assign("/workspace")}>
            {l("\u2190 Start over", "← Reiniciar")}
          </button>
          <div className="stage-indicator" aria-label={l("Workflow progress", "Progreso")}>
            <span className="stage-pill" data-active="true">1. {l("Confirm problem", "Confirmar problema")}</span>
            <span className="stage-pill">2. {l("Solve", "Resolver")}</span>
            <span className="stage-pill">3. {l("Feedback", "Comentarios")}</span>
          </div>
          <h1 className="mt-5 review-title" tabIndex={-1}>
            {l("Confirm the problem", "Confirma el problema")}
          </h1>
          <div className="split mt-6">
            <section className="card">
              <h2>{l("Original image", "Imagen original")}</h2>
              <img
                className="my-5 max-h-96 mx-auto"
                src={image}
                alt={l("Submitted math", "Trabajo enviado")}
              />
              <div className="actions">
                <button type="button" disabled={busy} onClick={() => void load(image, true)}>
                  <RotateCw />{l("Rotate", "Girar")}
                </button>
                <button type="button" disabled={busy} onClick={() => transcribeImage(image)}>
                  <ScanLine />{l("Rescan", "Volver a escanear")}
                </button>
                <button type="button" onClick={() => file.current?.click()}>
                  {l("Replace image", "Cambiar imagen")}
                </button>
              </div>
            </section>
            <section className="card">
              <h2>{l("Extracted problem", "Problema extraído")}</h2>
              {scanMeta?.topic && <p className="scan-topic-pill">{scanMeta.topic}</p>}
              <p>
                {l(
                  "Check the transcription for any mistakes (numbers, minus signs, or wording). Edit anything that looks off, then confirm.",
                  "Revisa la transcripción por si hay errores (números, signos menos o redacción). Edita lo necesario y luego confirma.",
                )}
              </p>
              {detectedQuestions.length >= 2 && (
                <div className="question-picker" role="group" aria-label={l("Select question", "Seleccionar pregunta")}>
                  {detectedQuestions.map((q, idx) => (
                    <button
                      key={q.number}
                      type="button"
                      className="question-chip"
                      aria-pressed={selectedQuestionIdx === idx}
                      onClick={() => {
                        setSelectedQuestionIdx(idx);
                        setProblemDraft(q.text);
                      }}
                    >
                      {l(`Question ${q.number}`, `Pregunta ${q.number}`)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="question-chip"
                    aria-pressed={selectedQuestionIdx === null}
                    onClick={() => {
                      setSelectedQuestionIdx(null);
                      setProblemDraft(detectedQuestions.map((q) => q.text).join("\n\n"));
                    }}
                  >
                    {l("All questions", "Todas")}
                  </button>
                </div>
              )}
              <div className="workspace-status">{statusBanner}{notice}</div>
              <textarea
                className="problem-editor mt-3"
                rows={Math.min(12, Math.max(5, problemDraft.split("\n").length + 2))}
                maxLength={3000}
                aria-label={l("Confirmed problem text", "Texto del problema confirmado")}
                placeholder={l(
                  "Extracting your problem from the image…",
                  "Extrayendo el problema de la imagen…",
                )}
                value={problemDraft}
                disabled={busy}
                onChange={(e) => setProblemDraft(e.target.value)}
              />
              {imageType === "problem_with_work" && uploadedWorkDraft.trim() && (
                <>
                  <p className="scan-topic-pill">
                    {l(
                      "Detected problem + your handwritten work",
                      "Problema detectado + tu procedimiento escrito",
                    )}
                  </p>
                  <label className="problem-field-label mt-3">
                    <span>{l("Your handwritten steps", "Tus pasos escritos")}</span>
                    <textarea
                      className="problem-editor mt-1"
                      rows={Math.min(8, Math.max(3, uploadedWorkDraft.split("\n").length + 1))}
                      maxLength={3000}
                      value={uploadedWorkDraft}
                      disabled={busy}
                      onChange={(e) => setUploadedWorkDraft(e.target.value)}
                    />
                  </label>
                </>
              )}
              <div className="actions mt-4">
                {imageType === "problem_with_work" && uploadedWorkDraft.trim() ? (
                  <>
                    <button
                      type="button"
                      className="primary"
                      disabled={busy || !problemDraft.trim()}
                      onClick={() => {
                        const prob = problemDraft.trim();
                        const steps = uploadedWorkDraft
                          .split(/\r\n?|\n/)
                          .map((s) => s.trim())
                          .filter(Boolean);
                        setConfirmedProblem(prob);
                        setScratchpad(steps.join("\n"));
                        setConfirmed(true);
                        setStartScaffold(null);
                        setGuidedStage("solve");
                        runCheckSteps(steps, prob);
                      }}
                    >
                      {l("Check My Uploaded Work", "Revisar mi trabajo subido")}{" "}
                      <ArrowRight aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || !problemDraft.trim()}
                      onClick={() => {
                        setConfirmedProblem(problemDraft.trim());
                        setScratchpad(uploadedWorkDraft.trim());
                        setConfirmed(true);
                        setStartScaffold(null);
                        setUniversalResult(undefined);
                        setGuidedStage("solve");
                        requestAnimationFrame(() => scratchpadRef.current?.focus());
                      }}
                    >
                      {l("Edit in Scratchpad", "Editar en el bloc")}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    disabled={busy || !problemDraft.trim()}
                    onClick={() => {
                      const prob = problemDraft.trim();
                      setConfirmedProblem(prob);
                      setConfirmed(true);
                      setStartScaffold(null);
                      setWorkedSolution(null);
                      setShowWorkedSolution(true);
                      setUniversalResult(undefined);
                      setTutorHistory([]);
                      setPendingFollowUp(undefined);
                      setGuidedStage("solve");
                      requestWorkedSolution(prob);
                      requestAnimationFrame(() => scratchpadRef.current?.focus());
                    }}
                  >
                    {l("Looks right — See Solution & Try", "Se ve bien — Ver solución y practicar")}{" "}
                    <ArrowRight aria-hidden="true" />
                  </button>
                )}
              </div>
            </section>
          </div>
        </>
      ) : guidedStage === "solve" && confirmedProblem ? (
        <>
          <button type="button" onClick={() => location.assign("/workspace")}>
            {l("\u2190 Start over", "← Reiniciar")}
          </button>
          <div className="stage-indicator" aria-label={l("Workflow progress", "Progreso")}>
            <span className="stage-pill" data-done="true">
              <Check aria-hidden="true" /> 1. {l("Confirm problem", "Confirmar problema")}
            </span>
            <span className="stage-pill" data-active={!universalResult ? "true" : undefined} data-done={universalResult ? "true" : undefined}>
              2. {l("Solve", "Resolver")}
            </span>
            <span className="stage-pill" data-active={universalResult ? "true" : undefined}>
              3. {l("Feedback", "Comentarios")}
            </span>
          </div>
          <h1 className="mt-5 review-title" tabIndex={-1}>
            {l("Solve the problem", "Resuelve el problema")}
          </h1>
          <section className="pinned-problem mt-4" aria-label={l("Confirmed problem", "Problema confirmado")}>
            <div className="pinned-problem-head">
              <span className="scan-topic-pill">
                {scanMeta?.topic || l("Confirmed problem", "Problema confirmado")}
              </span>
              <div className="pinned-problem-actions">
                {image && (
                  <button
                    type="button"
                    aria-expanded={showOriginalPhoto}
                    onClick={() => setShowOriginalPhoto((v) => !v)}
                  >
                    {showOriginalPhoto
                      ? l("Hide original image", "Ocultar imagen original")
                      : l("View original image", "Ver imagen original")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setProblemDraft(confirmedProblem);
                    setGuidedStage("confirm");
                    invalidateReview();
                  }}
                >
                  {l("Edit problem", "Editar problema")}
                </button>
              </div>
            </div>
            <p className="pinned-problem-text">{confirmedProblem}</p>
            {showOriginalPhoto && image && (
              <img
                className="pinned-problem-img"
                src={image}
                alt={l("Submitted math", "Trabajo enviado")}
              />
            )}
          </section>

          <section className="worked-solution-card mt-5" aria-label={l("Worked solution first", "Solución paso a paso primero")}>
            <div className="worked-solution-head">
              <h2>
                <Sparkles aria-hidden="true" />
                {workedSolution
                  ? l(`Step-by-step solution · ${workedSolution.topic}`, `Solución paso a paso · ${workedSolution.topic}`)
                  : l("Step-by-step worked solution", "Solución paso a paso")}
              </h2>
              <div className="pinned-problem-actions">
                {workedSolution ? (
                  <button
                    type="button"
                    aria-expanded={showWorkedSolution}
                    onClick={() => setShowWorkedSolution((v) => !v)}
                  >
                    {showWorkedSolution
                      ? l("Hide solution & try myself", "Ocultar solución e intentar")
                      : l("Show worked solution", "Mostrar solución")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => requestWorkedSolution(confirmedProblem)}
                  >
                    {l("Solve it for me first", "Resolver primero por mí")}
                  </button>
                )}
              </div>
            </div>
            {!workedSolution && (
              <p className="worked-solution-restated">
                {busy
                  ? l("Solving the problem step by step…", "Resolviendo el problema paso a paso…")
                  : l(
                      "Load the complete worked solution first, then try solving it yourself below to get feedback on any mistakes.",
                      "Carga la solución completa paso a paso primero y luego intenta resolverlo abajo para recibir consejos sobre tus errores.",
                    )}
              </p>
            )}
            {workedSolution && showWorkedSolution && (
              <>
                <p className="worked-solution-restated">
                  <RichText text={workedSolution.problemRestated} />
                </p>
                <ol className="worked-solution-steps">
                  {workedSolution.steps.map((step, i) => (
                    <li key={i} className="worked-solution-step">
                      <div className="worked-solution-step-head">
                        <span className="lesson-step-num" aria-hidden="true">{i + 1}</span>
                        <strong>{step.title}</strong>
                      </div>
                      <p className="worked-solution-work">
                        <RichText text={step.work} />
                      </p>
                      <p className="worked-solution-exp">
                        <RichText text={step.explanation} />
                      </p>
                    </li>
                  ))}
                </ol>
                <div className="worked-solution-answer">
                  <strong>{l("Final answer: ", "Respuesta final: ")}</strong>
                  <RichText text={workedSolution.finalAnswer} />
                </div>
                <p className="worked-solution-takeaway">
                  <strong>{l("Key takeaway: ", "Idea clave: ")}</strong>
                  <RichText text={workedSolution.keyTakeaway} />
                </p>
              </>
            )}
          </section>

          <section className="card mt-5">
            <h2 className="mb-3">{l("Now try it yourself", "Ahora inténtalo tú")}</h2>
            <div className="solve-mode-tabs" role="group" aria-label={l("Work mode", "Modo de trabajo")}>
              <button
                type="button"
                aria-pressed={!solveWithBoard}
                onClick={() => setSolveWithBoard(false)}
              >
                <Type aria-hidden="true" /> {l("Type work", "Escribir trabajo")}
              </button>
              <button
                type="button"
                aria-pressed={solveWithBoard}
                onClick={() => setSolveWithBoard(true)}
              >
                <PencilLine aria-hidden="true" /> {l("Whiteboard", "Pizarra")}
              </button>
            </div>

            <Activity mode={solveWithBoard ? "visible" : "hidden"}>
              <Whiteboard
                scan={(source) => void load(source, false, true)}
                initialProblem={{
                  image,
                  lines: [confirmedProblem],
                  topic: scanMeta?.topic,
                }}
              />
            </Activity>
            {!solveWithBoard && (
              <>
                <p className="mb-3">
                  {l(
                    "Write your work line by line — press Enter for a new step. We’ll check if it matches the problem before grading your steps.",
                    "Escribe tu trabajo línea por línea; pulsa Intro para un nuevo paso. Comprobaremos si coincide con el problema antes de revisar tus pasos.",
                  )}
                </p>
                {(!scratchpad.trim() || !scratchpad.includes("=")) && (
                  <div className="stuck-row mb-3">
                    <button
                      type="button"
                      className="universal-hint-toggle"
                      disabled={busy}
                      onClick={requestStartHint}
                    >
                      <Lightbulb aria-hidden="true" />
                      {l("Stuck on how to start?", "¿No sabes cómo empezar?")}
                    </button>
                  </div>
                )}
                {startScaffold && (
                  <div className="start-scaffold-card mb-3" role="status">
                    <p><strong>{startScaffold.prompt}</strong></p>
                    <p><b>{l("1. Givens:", "1. Datos:")}</b> {startScaffold.givensQuestion}</p>
                    <p><b>{l("2. Goal:", "2. Objetivo:")}</b> {startScaffold.goalQuestion}</p>
                    <p className="start-scaffold-tip">{startScaffold.firstMoveTip}</p>
                  </div>
                )}
                <textarea
                  ref={scratchpadRef}
                  className="scratchpad-input"
                  rows={5}
                  maxLength={4000}
                  disabled={busy}
                  aria-label={l("Your solution work", "Tu procedimiento")}
                  placeholder={l(
                    "Example:\nf(3) = 10\nf(8) = 7\n...",
                    "Ejemplo:\nf(3) = 10\nf(8) = 7\n...",
                  )}
                  value={scratchpad}
                  onChange={(e) => setScratchpad(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      runCheckSteps();
                    }
                  }}
                />
                <MathKeypad disabled={busy} onInsert={insertIntoScratchpad} />
                {scratchpad.trim() && (
                  <div className="scratchpad-preview" aria-label={l("Live math preview", "Vista previa matemática")}>
                    <small>{l("Preview", "Vista previa")}</small>
                    {scratchpad
                      .split(/\r\n?|\n/)
                      .map((line) => line.trim())
                      .filter(Boolean)
                      .slice(0, 12)
                      .map((line, i) => (
                        <div key={i} className="scratchpad-preview-line">
                          <StudentMath value={line} />
                        </div>
                      ))}
                  </div>
                )}
                <div className="workspace-status">{statusBanner}{notice}</div>
                <div className="actions mt-4">
                  <button
                    type="button"
                    className="primary"
                    disabled={busy || !scratchpad.trim()}
                    onClick={() => runCheckSteps()}
                  >
                    {l("Check My Work", "Revisar mi trabajo")} <ArrowRight aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>

          {universalResult && (
            <UniversalFeedback
              analysis={universalResult}
              work={work}
              busy={busy}
              onEdit={() => {
                setSolveWithBoard(false);
                requestAnimationFrame(() => scratchpadRef.current?.focus());
              }}
              onAsk={askUniversalFollowUp}
              history={tutorHistory}
              usedPhoto={image.startsWith("data:image/jpeg;base64,")}
              pendingMessage={pendingFollowUp}
              onRecheckLine={recheckLine}
              fixedBanner={fixedBanner}
              notice={<>{statusBanner}{notice}</>}
            />
          )}
        </>
      ) : !work.length ? (
        <>
          <div className="welcome">
            <div>
              <h1>
                {l("Worksheet checker", "Verificador de hojas de trabajo")}
              </h1>
              <p>
                {l(
                  "Check your steps and get a hint where the math first goes wrong.",
                  "Revisa tus pasos y recibe una pista en el primer error.",
                )}
              </p>
            </div>
            <div className="quickstart">
              <a href="/?judge=1">
                {l("60-second tour", "Recorrido de 60 segundos")}{" "}
                <ArrowRight aria-hidden="true" />
              </a>
              <a href="/compare">
                {l(
                  "Compare mistakes",
                  "Comparar errores",
                )}
              </a>
              <a href="/impact#validation">{l("See the evidence", "Ver la evidencia")}</a>
            </div>
          </div>
          <div className="start">
            <section
              className={"drop " + (drag ? "drag" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                hover(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                  hover(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                hover(false);
                load(e.dataTransfer.files[0]);
              }}
            >
              <div className="tabs">
                <button
                  aria-pressed={!drawing}
                  onClick={() => {
                    stop();
                    draw(false);
                  }}
                >
                  <Upload aria-hidden="true" /> {l("Upload", "Subir")}
                </button>
                <button
                  aria-pressed={drawing}
                  onClick={() => {
                    stop();
                    draw(true);
                  }}
                >
                  <PencilLine aria-hidden="true" /> {l("Whiteboard", "Pizarra")}
                </button>
                <button
                  onClick={() => {
                    stop();
                    editSteps(["", ""]);
                    pick(-1);
                  }}
                >
                  <Type aria-hidden="true" /> {l("Type steps", "Escribir")}
                </button>
              </div>
              <Activity mode={drawing ? "visible" : "hidden"}>
                <Whiteboard
                  scan={source => load(source, false, true)}
                  initialProblem={boardProblem}
                  onClearInitialProblem={() => setBoardProblem(null)}
                />
              </Activity>
              {!drawing && (
                <div
                  className="upload-area"
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("button, a"))
                      file.current?.click();
                  }}
                >
                  <span className="upload-mark"><FileUp aria-hidden="true" /></span>
                  <h2>
                    {l("Drop your work here", "Arrastra tu trabajo aquí")}
                  </h2>
                  <p>
                    {l(
                      "JPG, PNG or WebP \u00b7 Up to 10 MB",
                      "JPG, PNG o WebP · Hasta 10 MB",
                    )}
                  </p>
                  <div className="actions">
                    <button
                      className="primary"
                      onClick={() => file.current?.click()}
                    >
                      <Upload />
                      {l("Upload image", "Subir imagen")}
                    </button>
                    <button onClick={capture}>
                      <Camera />
                      {l("Use camera", "Usar cámara")}
                    </button>
                  </div>
                  <small>
                    <LockKeyhole />
                    {l(
                      "Images saved to Library become private covers",
                      "Las imágenes guardadas en Biblioteca son portadas privadas",
                    )}
                  </small>
                </div>
              )}
              <div className="workspace-status">{statusBanner}{notice}</div>
            </section>
            <section className="card examples">
              <h2>{l("Try a sample", "Prueba un ejemplo")}</h2>
              <p>
                {l(
                  "Find the first mistake, then try a correction.",
                  "Encuentra el primer error e intenta corregirlo.",
                )}
              </p>
              <div className="example-list">
                {samples.map(([name, topic, first, ...rest], i) => (
                  <button
                    className="example"
                    key={name}
                    onClick={() => {
                      stop();
                      pick(i);
                      editSteps([first, ...rest]);
                    }}
                  >
                    <span className="paper">{first}</span>
                    <span>
                      {es ? ["Distribución", "Suma de fracciones", "Signos negativos"][i] : name}
                      <small>{es ? ["Álgebra", "Fracciones", "Enteros"][i] : topic}</small>
                    </span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ))}
              </div>
              <TopicPicker choose={chooseTopic} />
              {canTutor && !judge && (
                <div className="universal-samples">
                  <small>
                    {l(
                      "Or try any math topic",
                      "O prueba cualquier tema matemático",
                    )}
                  </small>
                  <div className="universal-sample-row">
                    {UNIVERSAL_SAMPLES.map((item) => (
                      <button
                        key={item.en}
                        type="button"
                        className="universal-chip"
                        onClick={() => {
                          stop();
                          pick(-1);
                          setSampleSpanish(es);
                          setScanMeta({
                            topic: es ? item.topicEs : item.topicEn,
                            kind: "problem",
                          });
                          editSteps([...item.lines]);
                        }}
                      >
                        {es ? item.es : item.en}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
          <section className="steps">
            <h2>{l("How it works", "Cómo funciona")}</h2>
            <div>
              {[ScanLine, ListChecks].map((I, i) => (
                <article key={i}>
                  <span className="steps-icon" aria-hidden="true">
                    <I aria-hidden="true" />
                  </span>
                  <div>
                    <b>
                      {
                        [
                          l("Scan your work", "Escanea tu trabajo"),
                          l(
                            "Find the first misstep",
                            "Encuentra el primer error",
                          ),
                        ][i]
                      }
                    </b>
                    <p>
                      {
                        [
                          l(
                            "Review each line before checking.",
                            "Revisa cada línea antes de continuar.",
                          ),
                          l(
                            "Use guided hints to fix it yourself.",
                            "Usa pistas para corregirlo.",
                          ),
                        ][i]
                      }
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
          {canScan && (
            <small>
              {l(
                "Crop out names before uploading. Images are sent to the configured AI provider for transcription.",
                "Recorta los nombres antes de subir la imagen. El proveedor de IA recibe la imagen para transcribirla.",
              )}
            </small>
          )}{" "}
          {!session?.profile && (canTutor || canScan ? (
            <small className="mt-8">
              <Sparkles />{" "}
              {canTutor
                ? l(
                    "Upload any math photo (equations, word problems, sequences, geometry, calculus, stats) for instant step-by-step AI tutoring.",
                    "Sube cualquier foto de matemáticas (ecuaciones, problemas verbales, sucesiones, geometría, cálculo, estadística) para tutoría paso a paso con IA.",
                  )
                : l(
                    "Uploaded photos are transcribed automatically. Step checking runs locally.",
                    "Las fotos subidas se transcriben automáticamente. La revisión de pasos funciona localmente.",
                  )}
            </small>
          ) : demo && (
            <small className="mt-8">
              <FlaskConical />{" "}
              {l(
                "Sample problems are ready to try, or enter your own steps manually.",
                "Hay ejemplos listos para probar, o escribe tus propios pasos.",
              )}
            </small>
          ))}
          {!judge && (
            <small className="mt-3" style={{ color: "var(--muted)", display: "block" }}>
              {l(
                "Safety & privacy: place paper on a stable surface and cover names or faces before scanning. Photo metadata is stripped automatically.",
                "Seguridad y privacidad: coloca la hoja en una superficie estable y cubre nombres o rostros antes de escanear. Los metadatos de la foto se eliminan automáticamente.",
              )}
            </small>
          )}
        </>
      ) : (
        <>
          {!judge && (
            <button onClick={() => location.assign("/workspace")}>
              {l("\u2190 Start over", "← Reiniciar")}
            </button>
          )}
          {judge && (
            <div
              className="switchSample"
              role="group"
              aria-label={l("Sample problem", "Ejemplo")}
            >
              {tourSamples.map(([name, , ...lines], i) => (
                <button
                  disabled={busy}
                  key={name}
                  aria-pressed={sample === i}
                  onClick={() => {
                    stop();
                    pick(i);
                    editSteps(lines);
                  }}
                >
                  {es ? ["Distribución", "Fracciones", "Signos", "Causa incierta", "Trabajo válido"][i] : name}
                </button>
              ))}
            </div>
          )}
          <h1 className="mt-5 review-title" tabIndex={-1}>
            {result
              ? l("Your step check", "Revisión de pasos")
              : l("Review your work", "Revisa tu trabajo")}
          </h1>
          <div className="split mt-6">
            <section className="card">
              <h2>
                {sample < 0 && !image
                  ? l("Notebook", "Cuaderno")
                  : l("Original work", "Trabajo original")}
              </h2>
              {image ? (
                <>
                  <img
                    className="my-5 max-h-96 mx-auto"
                    src={image}
                    alt={l("Submitted math", "Trabajo enviado")}
                  />
                  <div className="actions">
                    {canTutor && !judge && (
                      <button
                        type="button"
                        className="primary"
                        disabled={busy}
                        onClick={() => {
                          setConfirmed(true);
                          const currentLines = work.map((line) => line.trim()).filter(Boolean);
                          runUniversalTutor(
                            currentLines.length
                              ? currentLines
                              : [
                                  l(
                                    "Please inspect this photo and teach me step by step how to solve the question(s) inside it.",
                                    "Por favor revisa esta foto y enséñame paso a paso cómo resolver la(s) pregunta(s) que contiene.",
                                  ),
                                ],
                          );
                        }}
                      >
                        <Sparkles />{l("Ask AI about this photo", "Preguntar a la IA sobre esta foto")}
                      </button>
                    )}
                    {!result && !universalResult && <button disabled={busy} onClick={() => void load(image, true)}>
                      <RotateCw />{l("Rotate", "Girar")}
                    </button>}
                    {!result && !universalResult && canScan && <button disabled={busy} onClick={() => scanImage(image)}>
                      <ScanLine />{l("Rescan", "Volver a escanear")}
                    </button>}
                    {!judge && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setBoardProblem({
                            image,
                            lines: work.map((line) => line.trim()).filter(Boolean),
                            topic: scanMeta?.topic,
                          });
                          invalidateReview();
                          setWork([]);
                          pick(-1);
                          draw(true);
                        }}
                      >
                        <PencilLine aria-hidden="true" />
                        {l("Solve on whiteboard", "Resolver en pizarra")}
                      </button>
                    )}
                    <button onClick={() => file.current?.click()}>{l("Replace image", "Cambiar imagen")}</button>
                  </div>
                </>
              ) : (
                <div className="paper large">
                  {(prepared ?? work).map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}
              {prepared && <FirstGuess work={work} choose={setGuess} guess={guess} index={result?.index} />}
              {prepared && !judge && <TopicPicker choose={chooseTopic} current={sample < 3 ? sample : sample - tourSamples.length} />}
            </section>
            <section className="card">
              <h2 ref={analysisHeading} tabIndex={-1} className="analysis-heading">
                {result || universalResult
                  ? l("Step analysis", "Análisis de pasos")
                  : l("Transcription", "Transcripción")}
              </h2>
              {scanMeta?.topic && !result && !universalResult && (
                <p className="scan-topic-pill">{scanMeta.topic}</p>
              )}
              {!result && !universalResult && (
                <p>
                  {image ? l(
                    "Compare each line with your image. Check minus signs, numbers, and any missing steps.",
                    "Compara cada línea con tu imagen. Revisa los signos menos, los números y los pasos que falten.",
                  ) : l("Review your steps before checking.", "Revisa tus pasos antes de continuar.")}
                  {image && !canScan && l(" Type the lines from your image below.", " Escribe abajo las líneas de tu imagen.")}
                </p>
              )}
              {!result && !universalResult && !judge && (
                <small className="my-3">
                  {l(
                    "Paste several lines at once or press Enter for a new step.",
                    "Pega varias líneas o pulsa Intro para añadir un paso.",
                  )}{" "}
                  {canTutor
                    ? l(
                        "Works with any math — algebra, quadratics, functions, sequences, geometry, calculus, stats, or word problems.",
                        "Funciona con cualquier tema: álgebra, cuadráticas, funciones, sucesiones, geometría, cálculo, estadística o problemas verbales.",
                      )
                    : demo &&
                      l(
                        "Use one variable throughout. Arithmetic steps can start with =.",
                        "Usa una sola variable. Los pasos aritméticos pueden empezar con =.",
                      )}
                </small>
              )}
              {!universalResult && (!result || idx < 0) && (
                <div className="workspace-status">{statusBanner}{notice}</div>
              )}
              {work.map((s, i) => {
                const useTextarea = !result && !universalResult && (s.length > 100 || /[\r\n]/.test(s));
                return (
                <div
                  key={i}
                  className={
                    "line " +
                    (universalResult
                      ? universalResult.firstIssueLine === i
                        ? "bad"
                        : "dim"
                      : !result
                        ? ""
                        : idx === i
                          ? fixed
                            ? "good"
                            : "bad"
                          : idx < 0 || idx > i
                            ? "good"
                            : "dim")
                  }
                >
                  <b>{i + 1}</b>
                  <div className="min-w-0 flex-1">
                    {!result && !universalResult && (
                      useTextarea ? (
                        <textarea
                          ref={(el) => {
                            stepInputRefs.current[i] = el;
                          }}
                          className="step-textarea"
                          rows={Math.min(8, Math.max(3, Math.ceil(s.length / 72)))}
                          aria-label={l("Step ", "Paso ") + (i + 1)}
                          value={s}
                          disabled={busy}
                          onFocus={() => {
                            activeStepRef.current = i;
                          }}
                          onPaste={(event) => pasteSteps(event, i)}
                          onKeyDown={(event) => {
                            if (
                              (event.metaKey || event.ctrlKey) &&
                              event.key === "Enter" &&
                              !event.nativeEvent.isComposing
                            ) {
                              event.preventDefault();
                              checkSteps();
                            }
                          }}
                          maxLength={1200}
                          placeholder={l("Step or problem ", "Paso o problema ") + (i + 1)}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            const wasTextarea = s.length > 100 || /[\r\n]/.test(s);
                            const nextTextarea = nextVal.length > 100 || /[\r\n]/.test(nextVal);
                            if (wasTextarea !== nextTextarea) {
                              pendingCursorRef.current = {
                                kind: "step",
                                index: i,
                                pos: e.target.selectionStart ?? nextVal.length,
                              };
                            }
                            editSteps(
                              work.map((l, j) => (i === j ? nextVal : l)),
                            );
                          }}
                        />
                      ) : (
                        <input
                          ref={(el) => {
                            stepInputRefs.current[i] = el;
                          }}
                          aria-label={l("Step ", "Paso ") + (i + 1)}
                          value={s}
                          disabled={busy}
                          onFocus={() => {
                            activeStepRef.current = i;
                          }}
                          onPaste={(event) => pasteSteps(event, i)}
                          onKeyDown={(event) => {
                            if (
                              (event.metaKey || event.ctrlKey) &&
                              event.key === "Enter" &&
                              !event.nativeEvent.isComposing
                            ) {
                              event.preventDefault();
                              checkSteps();
                              return;
                            }
                            if (
                              event.key !== "Enter" ||
                              event.nativeEvent.isComposing
                            )
                              return;
                            event.preventDefault();
                            if (!work[i].trim()) return;
                            if (i === work.length - 1 && work.length < 20)
                              editSteps([...work, ""]);
                            requestAnimationFrame(() =>
                              document
                                .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".line input, .line textarea")
                                [i + 1]?.focus(),
                            );
                          }}
                          maxLength={1200}
                          placeholder={l("Step ", "Paso ") + (i + 1)}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            const wasTextarea = s.length > 100 || /[\r\n]/.test(s);
                            const nextTextarea = nextVal.length > 100 || /[\r\n]/.test(nextVal);
                            if (wasTextarea !== nextTextarea) {
                              pendingCursorRef.current = {
                                kind: "step",
                                index: i,
                                pos: e.target.selectionStart ?? nextVal.length,
                              };
                            }
                            editSteps(
                              work.map((l, j) => (i === j ? nextVal : l)),
                            );
                          }}
                        />
                      )
                    )}
                    {universalResult ? (
                      <p className="step-prose">{s}</p>
                    ) : (
                      <StudentMath value={fixed && idx === i ? fix : s} />
                    )}
                  </div>
                  {!result && !universalResult && work.length > 1 ? (
                    <button
                      disabled={busy}
                      aria-label={l("Remove step ", "Eliminar paso ") + (i + 1)}
                      onClick={() => {
                        editSteps(work.filter((_, j) => j !== i));
                        extracted(scan.filter((_, j) => j !== i));
                      }}
                    >
                      <X />
                    </button>
                  ) : fixed && idx === i ? (
                    <strong>{l("Corrected", "Corregido")}</strong>
                  ) : result && (idx < 0 || idx > i) ? (
                    <Check />
                  ) : idx === i ? (
                    l("Check here", "Revisa aquí")
                  ) : (
                    ""
                  )}
                </div>
                );
              })}
              {!result && !universalResult && (
                <>
                  <MathKeypad disabled={busy} onInsert={insertIntoStep} />
                  {!judge && hasAnyStepText && (
                    <p
                      className={`checker-mode ${
                        willUseUniversal ? "checker-mode--universal" : "checker-mode--exact"
                      }`}
                    >
                      {willUseUniversal ? (
                        <>
                          <Sparkles aria-hidden="true" />
                          {l(
                            "Universal AI review · Any math topic",
                            "Revisión universal con IA · Cualquier tema",
                          )}
                        </>
                      ) : (
                        <>
                          <ShieldCheck aria-hidden="true" />
                          {l(
                            "Exact symbolic verification · Zero hallucination",
                            "Verificación simbólica exacta · Sin alucinaciones",
                          )}
                        </>
                      )}
                    </p>
                  )}
                  <div className="actions">
                    <button
                      disabled={busy || work.length >= 20}
                      onClick={() => editSteps([...work, ""])}
                    >
                      <Plus />
                      {l("Add line", "Añadir línea")}
                    </button>
                    <button
                      className="primary transcription-check"
                      disabled={busy || work.some((l) => !l.trim())}
                      onClick={checkSteps}
                    >
                      {image ? l("Confirm transcription and check", "Confirmar transcripción y revisar") : l("Check steps", "Revisar pasos")} <ArrowRight />
                    </button>
                  </div>
                </>
              )}
              {(result || universalResult) && (
                <div className="actions flex-wrap">
                  {result && idx >= 0 && <button type="button" onClick={focusFeedback}>
                    {l(`Go to step ${idx + 1} feedback`, `Ir a los comentarios del paso ${idx + 1}`)}
                    <ChevronRight aria-hidden="true" />
                  </button>}
                  {!fixed && <button disabled={busy} onClick={resume}>
                    {l("Edit transcription", "Editar transcripción")}
                  </button>}
                </div>
              )}
              {accounts && (!image || confirmed) && work.some((line) => line.trim()) && (
                <button disabled={busy || savingCopy} onClick={() => void savePrivateCopy()}>
                  {savingCopy ? l("Saving…", "Guardando…") : l("Save to Library", "Guardar en Biblioteca")}
                </button>
              )}
              {idx === -1 && (
                <div className="good valid-summary" role="status">
                  <Check aria-hidden="true" />
                  <p>
                    {l(
                      "No error detected. Can you explain each change?",
                      "No se detectaron errores. ¿Puedes explicar cada cambio?",
                    )}
                  </p>
                </div>
              )}
            </section>
          </div>
          {result && idx >= 0 && (
            <section className="card mt-5" aria-labelledby="step-feedback">
              <span className="verify-badge">
                <ShieldCheck aria-hidden="true" />
                {l("Exact symbolic check", "Verificación simbólica exacta")}
              </span>
              <h2 id="step-feedback" ref={feedbackHeading} tabIndex={-1} className="worksheet-feedback-heading">
                {l(`Step ${idx + 1} feedback`, `Comentarios del paso ${idx + 1}`)}
              </h2>
              {fixed ? (<div className="repaired-step" ref={practiceArea} tabIndex={-1}>
                <div role="status" className="good rounded-xl p-4 mb-4">
                  <strong>
                    {l("You corrected step ", "Corregiste el paso ")}
                    {idx + 1}
                  </strong>
                  <div className="actions my-2 flex-wrap">
                    <StudentMath value={work[idx]} />
                    <ArrowRight />
                    <StudentMath value={fix} />
                  </div>
                  <p>
                    {l(
                      "What changed in your reasoning?",
                      "¿Qué cambió en tu razonamiento?",
                    )}{" "}
                    {idx + 1 < work.length &&
                      l(
                        "Later steps still need checking.",
                        "Aún quedan pasos por revisar.",
                      )}
                  </p>
                </div>
                {practice && <WorksheetPractice key={practice.prompt} practice={practice} attempt={attempt} disabled={busy || practiceBusy}
                  skill={inferredSkill} initial={round?.initial}
                  check={checkPractice} difficulty={round ? tier(round.initial) : undefined}
                  position={round ? round.previousPrompts.length + 1 : undefined}
                  next={round && round.previousPrompts.length < 2 ? nextPractice : undefined} />}
                {!practice && inferredSkill !== undefined && <button disabled={practiceBusy} onClick={startPractice}>
                  {l("Try a related problem", "Prueba un problema relacionado")}
                </button>}
                {judge ? <a className="primary mt-3" href="/teacher?judge=1">
                  {l("See the teacher view", "Ver la vista docente")} <ArrowRight />
                </a> : (
                  <div className="actions mt-3">
                    <button type="button" disabled={busy} onClick={resume}>
                      {l("Continue with my correction", "Continuar con mi corrección")}
                    </button>
                    <button type="button" onClick={() => void copyExactNotes()}>
                      {notesCopied === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                      {notesCopied === "copied"
                        ? l("Copied!", "¡Copiado!")
                        : notesCopied === "failed"
                          ? l("Copy unavailable", "Copia no disponible")
                          : l("Copy study notes", "Copiar apuntes")}
                    </button>
                  </div>
                )}
              </div>
              ) : (
                <div className="feedback-columns">
                 <div>
                  {mistake && <WorksheetEvidence evidence={mistake.evidence} />}
                  <p className="feedback-cause">{inferredSkill === undefined ? l("Cause uncertain", "Causa incierta") :
                    <>{l("Likely misconception", "Posible error conceptual")} · <strong>{tr(skills[inferredSkill][0])}</strong></>}</p>
                  {inferredSkill === undefined && (
                    <p>
                      {l(
                        "I found a change in the math, but I’m unsure why it happened. Let’s check it together.",
                        "Detecté un cambio, pero no sé por qué ocurrió. Revisémoslo.",
                      )}
                    </p>
                  )}
                  <h3 className="feedback-question">{tr(inferredSkill === undefined ? skills[16][1] : result.question)}</h3>
                  {inferredSkill === undefined && (
                    <details className="mb-4">
                      <summary>
                        {l(
                          "Help narrow down the cause",
                          "Ayuda a identificar la causa",
                        )}
                      </summary>
                      <p>
                        {l(
                          "Which operation did you intend to perform? Write it on its own, then check what it changes in the previous line.",
                          "¿Qué operación querías hacer? Escríbela por separado y comprueba qué cambia en la línea anterior.",
                        )}
                      </p>
                      <p>
                        {l(
                          "Does the same rule work with simpler numbers? Try that before revising this step.",
                          "¿Funciona la misma regla con números más sencillos? Pruébala antes de corregir este paso.",
                        )}
                      </p>
                    </details>
                  )}
                  {(inferredSkill === undefined ? skills[16].slice(2) : result.hints).slice(0, level).map((h: string, i: number) => (
                    <p className="hint-line" key={i}>
                      {
                        [
                          l("Concept", "Concepto"),
                          l("Structure", "Estructura"),
                          l("Focus", "Enfoque"),
                        ][i]
                      }{" "}
                      · {tr(h)}
                    </p>
                  ))}
                  {level < 3 && (
                    <button className="mb-4" onClick={() => hint(level + 1)}>
                      <Lightbulb />
                      {l("Hint", "Pista")} {level + 1} {l("of", "de")} 3
                    </button>
                  )}
                 </div>
                 {inferredSkill !== undefined && <VisualHint skill={inferredSkill} expanded />}
                 {inferredSkill !== undefined && (
                   <VisualConceptBridge skill={inferredSkill} misconceptionId={result.taxonomyId} />
                 )}
                </div>
              )}
              {!fixed && (
                <>
                  <form
                    className="correction-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(
                        "verify-step",
                        { work: work.slice(0, idx + 1), id: result.id, fix, ...(prepared && {classCode:"DEMO"}) },
                        (r) => {
                          success(r.valid);
                          if (judge && r.valid && !result.uncertain)
                            tourEvent(result.skill, true);
                          if (r.valid) {
                            if (!judge) {
                              emitLiveTelemetry({
                                classCode: "DEMO",
                                skill: result.skill,
                                misconceptionId: result.taxonomyId,
                                resolved: true,
                              });
                            }
                            startPractice();
                          }
                        },
                      );
                    }}
                  >
                    <input
                      ref={fixInputRef}
                      required
                      maxLength={200}
                      aria-label={l("Fix Step ", "Corregir paso ") + (idx + 1)}
                      placeholder={l("Fix Step ", "Corregir paso ") + (idx + 1)}
                      value={fix}
                      disabled={busy}
                      onChange={(e) => {
                        cancel();
                        type(e.target.value);
                        success(undefined);
                      }}
                    />
                    <button disabled={busy || !fix.trim()} className="primary shrink-0">
                      {l("Check fix", "Verificar")}
                    </button>
                  </form>
                  <MathKeypad disabled={busy} onInsert={insertIntoFix} />
                  {fix.trim() && (
                    <div className="fix-preview">
                      <small>{l("Preview", "Vista previa")}</small>
                      <StudentMath value={fix} />
                    </div>
                  )}
                </>
              )}
              {fixed === false && (
                <p role="status">
                  {l("Try again.", "Inténtalo de nuevo.")} {tr(inferredSkill === undefined ? skills[16][1] : result.question)}
                </p>
              )}
              {judge && !fixed && <a className="tour-report" href="/teacher?judge=1">
                {l("Open class report", "Abrir informe de clase")} <ArrowRight aria-hidden="true" />
              </a>}
              <div className="workspace-status">{statusBanner}{notice}</div>
              <Explain
                match={result.match && inferredSkill === undefined ? { ...result.match, uncertain: true } : result.match}
                index={idx}
                demo={demo || !!prepared}
                prepared={prepared}
                work={work}
                scan={scan}
                skill={result.skill}
                taxonomyId={result.taxonomyId}
                uncertain={inferredSkill === undefined}
                passed={result.passed}
              />
            </section>
          )}
          {universalResult && (
            <UniversalFeedback
              analysis={universalResult}
              work={work}
              busy={busy}
              onEdit={resume}
              onAsk={askUniversalFollowUp}
              history={tutorHistory}
              usedPhoto={image.startsWith("data:image/jpeg;base64,")}
              pendingMessage={pendingFollowUp}
              notice={<>{statusBanner}{notice}</>}
            />
          )}
        </>
      )}
    </>
  );
}
