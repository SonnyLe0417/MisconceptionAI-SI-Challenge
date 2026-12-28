"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  AlertCircle,
  Check,
  Eraser,
  HelpCircle,
  Highlighter,
  ImagePlus,
  Lightbulb,
  MessageSquare,
  Pencil,
  Redo2,
  ScanLine,
  Send,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import {
  drawBoardGuide,
  drawPhotoBoard,
  WHITEBOARD_LESSONS,
  type BoardGuide,
} from "../lib/whiteboard-lessons";
import { prepare } from "../lib/image";
import type { UniversalAnalysis } from "../lib/provider";
import { responses } from "../lib/responses";
import { useLanguage } from "./locale";
import { isJudge, useApi } from "./shared";
import { RichText, type TutorMessage } from "./UniversalFeedback";

type Point = [number, number];
type Tool = "pen" | "highlighter" | "eraser";
type Stroke = { points: Point[]; tool: Tool; color: string };
type FreeGuide = "dots" | "lines" | "grid";

export type WhiteboardProblem = {
  image: string;
  lines?: string[];
  topic?: string;
};

const WIDTH = 1200;
const HEIGHT = 720;
const INK_COLORS = [
  { hex: "#142854", en: "Navy ink", es: "Tinta azul" },
  { hex: "#1d6f52", en: "Green ink", es: "Tinta verde" },
  { hex: "#b44234", en: "Red ink", es: "Tinta roja" },
] as const;

const FREE_GUIDES: { id: FreeGuide; en: string; es: string }[] = [
  { id: "dots", en: "Dots", es: "Puntos" },
  { id: "lines", en: "Lines", es: "Líneas" },
  { id: "grid", en: "Grid", es: "Cuadrícula" },
];

function drawStrokePath(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  if (!stroke.points.length) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (stroke.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 44;
    ctx.strokeStyle = "#000000";
  } else if (stroke.tool === "highlighter") {
    ctx.globalCompositeOperation = "source-over";
    ctx.lineWidth = 28;
    ctx.strokeStyle = "rgba(245, 200, 76, 0.36)";
  } else {
    ctx.globalCompositeOperation = "source-over";
    ctx.lineWidth = 5;
    ctx.strokeStyle = stroke.color;
  }
  ctx.beginPath();
  ctx.moveTo(stroke.points[0][0], stroke.points[0][1]);
  ctx.lineTo(stroke.points[0][0] + 0.1, stroke.points[0][1]);
  for (let i = 1; i < stroke.points.length; i++) {
    ctx.lineTo(stroke.points[i][0], stroke.points[i][1]);
  }
  ctx.stroke();
  ctx.restore();
}

export function Whiteboard({
  scan,
  initialProblem,
  onClearInitialProblem,
}: {
  scan: (file: File) => void;
  initialProblem?: WhiteboardProblem | null;
  onClearInitialProblem?: () => void;
}) {
  const { es, l } = useLanguage();
  const { code, canScan, canTutor, judge, busy, run, cancel, notice } = useApi();

  const [lessonId, setLessonId] = useState<string | null>(null);
  const [freeGuide, setFreeGuide] = useState<FreeGuide>("dots");
  const [tool, setTool] = useState<Tool>("pen");
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [count, setCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);
  const [hintIndex, setHintIndex] = useState(0);

  const [uploadedPhoto, setUploadedPhoto] = useState("");
  const [uploadedLines, setUploadedLines] = useState<string[]>([]);
  const [uploadedTopic, setUploadedTopic] = useState<string | undefined>();
  const [photoLayout, setPhotoLayout] = useState<"side" | "overlay">("side");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const [coachAnalysis, setCoachAnalysis] = useState<UniversalAnalysis>();
  const [coachHistory, setCoachHistory] = useState<TutorMessage[]>([]);
  const [coachPending, setCoachPending] = useState<string>();
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachHintLevel, setCoachHintLevel] = useState(0);
  const [coachStepCount, setCoachStepCount] = useState(1);

  const canvas = useRef<HTMLCanvasElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const scanAbortRef = useRef<AbortController | null>(null);
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;
  const hydratedProblemRef = useRef<WhiteboardProblem | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const redoStack = useRef<Stroke[]>([]);

  const activeLesson = !uploadedPhoto && lessonId
    ? WHITEBOARD_LESSONS.find((item) => item.id === lessonId) ?? null
    : null;
  const activeGuide: BoardGuide = activeLesson?.guide ?? freeGuide;

  const ensureInkCanvas = useCallback(() => {
    if (!inkCanvas.current && typeof document !== "undefined") {
      const off = document.createElement("canvas");
      off.width = WIDTH;
      off.height = HEIGHT;
      inkCanvas.current = off;
    }
    return inkCanvas.current;
  }, []);

  const composite = useCallback(() => {
    const display = canvas.current;
    if (!display) return;
    const ctx = display.getContext("2d");
    if (!ctx) return;
    const photoImg = photoImgRef.current;
    if (uploadedPhoto && photoImg && photoImg.complete && photoImg.naturalWidth > 0) {
      drawPhotoBoard(ctx, photoImg, photoLayout, WIDTH, HEIGHT);
    } else {
      drawBoardGuide(ctx, activeGuide, WIDTH, HEIGHT);
    }
    const ink = inkCanvas.current;
    if (ink) ctx.drawImage(ink, 0, 0);
  }, [activeGuide, uploadedPhoto, photoLayout]);

  const redrawAll = useCallback(() => {
    const ink = ensureInkCanvas();
    if (ink) {
      const ictx = ink.getContext("2d");
      if (ictx) {
        ictx.clearRect(0, 0, WIDTH, HEIGHT);
        for (const stroke of strokes.current) {
          drawStrokePath(ictx, stroke);
        }
      }
    }
    composite();
    setCount(strokes.current.length);
    setRedoCount(redoStack.current.length);
  }, [composite, ensureInkCanvas]);

  useEffect(() => {
    composite();
  }, [composite]);

  useEffect(() => {
    if (!uploadedPhoto) {
      photoImgRef.current = null;
      composite();
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      photoImgRef.current = img;
      composite();
    };
    img.onerror = () => {
      if (cancelled) return;
      photoImgRef.current = null;
      composite();
    };
    img.src = uploadedPhoto;
    return () => {
      cancelled = true;
    };
  }, [uploadedPhoto, composite]);

  useEffect(() => () => {
    scanAbortRef.current?.abort();
  }, []);

  const resetCoach = useCallback(() => {
    cancelRef.current();
    setCoachAnalysis(undefined);
    setCoachHistory([]);
    setCoachPending(undefined);
    setCoachQuestion("");
    setCoachHintLevel(0);
    setCoachStepCount(1);
  }, []);

  useEffect(() => {
    if (!initialProblem?.image) {
      hydratedProblemRef.current = null;
      return;
    }
    if (hydratedProblemRef.current === initialProblem) return;
    hydratedProblemRef.current = initialProblem;
    scanAbortRef.current?.abort();
    setLessonId(null);
    setHintIndex(0);
    setUploadedPhoto(initialProblem.image);
    setUploadedLines((initialProblem.lines ?? []).map((s) => s.trim()).filter(Boolean));
    setUploadedTopic(initialProblem.topic);
    setPhotoLayout("side");
    setPhotoError("");
    setPhotoBusy(false);
    resetCoach();
  }, [initialProblem, resetCoach]);

  function clearPhoto(notifyParent = true) {
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setUploadedPhoto("");
    setUploadedLines([]);
    setUploadedTopic(undefined);
    setPhotoError("");
    setPhotoBusy(false);
    photoImgRef.current = null;
    resetCoach();
    if (notifyParent) onClearInitialProblem?.();
  }

  function selectLesson(nextId: string | null) {
    if (uploadedPhoto) clearPhoto(true);
    setLessonId(nextId);
    setHintIndex(0);
    resetCoach();
  }

  const loadProblemPhoto = useCallback(
    async (file: File) => {
      scanAbortRef.current?.abort();
      const controller = new AbortController();
      scanAbortRef.current = controller;
      setPhotoBusy(true);
      setPhotoError("");
      resetCoach();
      try {
        const url = await prepare(file, false, 1500);
        if (controller.signal.aborted) return;
        setLessonId(null);
        setHintIndex(0);
        setUploadedPhoto(url);
        setUploadedLines([]);
        setUploadedTopic(undefined);
        setPhotoLayout("side");
        if (canScan && !judge) {
          try {
            const res = await fetch("/api/scan", {
              method: "POST",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28000)]),
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                classCode: code,
                judge: isJudge(),
                image: url,
              }),
            });
            const data: unknown = await res.json().catch(() => null);
            if (controller.signal.aborted) return;
            if (res.ok) {
              const parsed = responses.scan.safeParse(data);
              if (parsed.success) {
                setUploadedLines(parsed.data.lines.map((line) => line.latex.trim()).filter(Boolean));
                setUploadedTopic(parsed.data.topic);
              }
            }
          } catch {
            // Background OCR failure should not block solving or coaching on the photo directly.
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPhotoError(
            error instanceof Error && error.message
              ? error.message
              : l(
                  "Could not read this image. Choose a JPG, PNG, or WebP photo up to 10 MB.",
                  "No se pudo leer esta imagen. Elige una foto JPG, PNG o WebP de hasta 10 MB.",
                ),
          );
        }
      } finally {
        if (scanAbortRef.current === controller) {
          scanAbortRef.current = null;
          setPhotoBusy(false);
        }
      }
    },
    [canScan, code, judge, l, resetCoach],
  );

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const pasted = item.getAsFile();
          if (pasted) {
            event.preventDefault();
            void loadProblemPhoto(pasted);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadProblemPhoto]);

  function finishStroke(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget;
    if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
    if (strokes.current.at(-1)?.points.length === 0) {
      strokes.current.pop();
      setCount(strokes.current.length);
    }
  }

  function draw(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget;
    if (!e.isPrimary) return;
    if (e.type === "pointerdown") {
      c.setPointerCapture(e.pointerId);
      strokes.current.push({ points: [], tool, color: inkColor });
      if (redoStack.current.length) {
        redoStack.current = [];
        setRedoCount(0);
      }
    }
    if (!c.hasPointerCapture(e.pointerId)) return;
    const box = c.getBoundingClientRect();
    const stroke = strokes.current.at(-1);
    if (!stroke || !box.width || !box.height) return;
    const pt: Point = [
      ((e.clientX - box.left) * WIDTH) / box.width,
      ((e.clientY - box.top) * HEIGHT) / box.height,
    ];
    const ink = ensureInkCanvas();
    const ictx = ink?.getContext("2d");
    if (!ink || !ictx) return;

    stroke.points.push(pt);
    if (stroke.tool === "highlighter") {
      ictx.clearRect(0, 0, WIDTH, HEIGHT);
      for (const s of strokes.current) drawStrokePath(ictx, s);
    } else {
      ictx.save();
      ictx.lineCap = "round";
      ictx.lineJoin = "round";
      if (stroke.tool === "eraser") {
        ictx.globalCompositeOperation = "destination-out";
        ictx.lineWidth = 44;
        ictx.strokeStyle = "#000000";
      } else {
        ictx.globalCompositeOperation = "source-over";
        ictx.lineWidth = 5;
        ictx.strokeStyle = stroke.color;
      }
      const prev = stroke.points.length >= 2
        ? stroke.points[stroke.points.length - 2]
        : ([pt[0] + 0.1, pt[1]] as Point);
      ictx.beginPath();
      ictx.moveTo(prev[0], prev[1]);
      ictx.lineTo(pt[0], pt[1]);
      ictx.stroke();
      ictx.restore();
    }
    composite();
    if (stroke.points.length === 1) setCount(strokes.current.length);
  }

  function handleUndo() {
    const popped = strokes.current.pop();
    if (!popped) return;
    redoStack.current.push(popped);
    redrawAll();
  }

  function handleRedo() {
    const restored = redoStack.current.pop();
    if (!restored) return;
    strokes.current.push(restored);
    redrawAll();
  }

  function handleClear() {
    strokes.current = [];
    redoStack.current = [];
    resetCoach();
    redrawAll();
  }

  function coachWorkContext(): string[] {
    if (uploadedPhoto) {
      const modeNote =
        count > 0
          ? photoLayout === "overlay"
            ? l(
                "The student uploaded this problem photo and drew annotations directly on top of it. Check their reasoning and guide their next step toward solving the problem in the photo.",
                "El estudiante subió esta foto del problema y dibujó anotaciones encima. Revisa su razonamiento y guía su siguiente paso para resolver el problema.",
              )
            : l(
                "The student uploaded this problem photo (shown on the left) and is writing their solution steps on the right side. Check their drawn steps against the problem in the photo and guide them Socratic-style.",
                "El estudiante subió esta foto del problema (a la izquierda) y está escribiendo su solución a la derecha. Revisa sus pasos frente al problema de la foto y guíalo de forma socrática.",
              )
          : l(
              "The student uploaded this problem photo and hasn't written any steps yet. Help them understand what the problem is asking and guide them on just the first step without giving away the final answer.",
              "El estudiante subió esta foto del problema y aún no ha escrito pasos. Ayúdale a entender qué pide el problema y guíalo solo en el primer paso sin dar la respuesta final.",
            );
      if (uploadedLines.length) {
        return [
          ...uploadedLines.slice(0, 18),
          modeNote,
        ];
      }
      return [
        `${uploadedTopic ? `${uploadedTopic}: ` : ""}${modeNote}`,
      ];
    }
    if (activeLesson) {
      return [
        `${activeLesson.topic[es ? 1 : 0]}: ${activeLesson.prompt[es ? 1 : 0]}`,
      ];
    }
    return [
      l(
        "Freehand math whiteboard drawing — inspect the student's handwritten math, diagrams, or graphs in the image.",
        "Dibujo libre en la pizarra matemática: revisa los cálculos, diagramas o gráficas escritos a mano en la imagen.",
      ),
    ];
  }

  function askCoach() {
    const source = canvas.current;
    if (!source || (!count && !uploadedPhoto) || busy) return;
    composite();
    const image = source.toDataURL("image/jpeg", 0.84);
    if (!image.startsWith("data:image/jpeg;base64,")) return;
    run(
      "tutor",
      {
        work: coachWorkContext(),
        language: es ? "es" : "en",
        image,
      },
      (reply) => {
        setCoachAnalysis(reply);
        setCoachHistory([]);
        setCoachPending(undefined);
        setCoachHintLevel(0);
        setCoachStepCount(1);
      },
    );
  }

  function sendCoachFollowUp(message: string) {
    if (!coachAnalysis || busy) return;
    const priorHistory = coachHistory
      .map((turn) => ({ role: turn.role, text: turn.text }))
      .slice(-6);
    setCoachPending(message);
    run(
      "tutor-followup",
      {
        work: coachWorkContext(),
        summary: coachAnalysis.summary,
        message,
        history: priorHistory,
        language: es ? "es" : "en",
      },
      (reply) => {
        setCoachPending(undefined);
        setCoachHistory((prev) => [
          ...prev,
          { role: "student", text: message },
          {
            role: "tutor",
            text: reply.reply,
            status: reply.status,
            nextQuestion: reply.nextQuestion,
          },
        ]);
      },
      () => {
        setCoachPending(undefined);
        return false;
      },
    );
  }

  const statusMeta = coachAnalysis
    ? {
        correct: { label: l("Looks solid", "Se ve correcto"), cls: "good", Icon: Check },
        mistake: { label: l("Misconception spotted", "Error detectado"), cls: "bad", Icon: AlertCircle },
        "needs-work": { label: l("Needs a closer look", "Requiere revisión"), cls: "warn", Icon: HelpCircle },
        unclear: { label: l("Let’s explore together", "Revisémoslo juntos"), cls: "warn", Icon: HelpCircle },
      }[coachAnalysis.status]
    : null;

  const canAskCoach = Boolean((count > 0 || uploadedPhoto) && !busy);
  const coachButtonLabel = coachAnalysis
    ? l("Re-check board", "Volver a revisar")
    : uploadedPhoto && !count
      ? l("Help me start", "Ayúdame a empezar")
      : l("Coach me", "Guíame");

  const coachLessonSteps = coachAnalysis?.lessonSteps ?? [];
  const visibleCoachSteps = Math.min(coachStepCount, coachLessonSteps.length);

  return (
    <div className="board">
      <input
        ref={photoInputRef}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif"
        onChange={(e) => {
          const picked = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (picked) void loadProblemPhoto(picked);
        }}
      />

      <div
        className="board-lessons"
        role="group"
        aria-label={l("Guided whiteboard lessons", "Lecciones guiadas en pizarra")}
      >
        <button
          type="button"
          className="board-lesson-chip"
          aria-pressed={!lessonId && !uploadedPhoto}
          onClick={() => selectLesson(null)}
        >
          {l("Freehand", "Libre")}
        </button>
        <button
          type="button"
          className="board-lesson-chip board-upload-chip"
          aria-pressed={Boolean(uploadedPhoto)}
          disabled={photoBusy}
          onClick={() => photoInputRef.current?.click()}
        >
          <ImagePlus aria-hidden="true" />
          {photoBusy ? l("Loading photo…", "Cargando foto…") : l("Upload photo", "Subir foto")}
        </button>
        {WHITEBOARD_LESSONS.map((lesson) => (
          <button
            key={lesson.id}
            type="button"
            className="board-lesson-chip"
            aria-pressed={!uploadedPhoto && lessonId === lesson.id}
            onClick={() => selectLesson(lesson.id)}
          >
            {lesson.label[es ? 1 : 0]}
          </button>
        ))}
      </div>

      {photoError && (
        <p role="alert" className="board-photo-error">
          {photoError}
        </p>
      )}

      {uploadedPhoto && (
        <div className="board-prompt">
          <div className="board-prompt-head">
            <span className="scan-topic-pill">
              {uploadedTopic || l("Your uploaded problem", "Tu problema subido")}
            </span>
            <div className="board-photo-controls">
              <button
                type="button"
                className="universal-hint-toggle"
                aria-pressed={photoLayout === "side"}
                onClick={() => setPhotoLayout("side")}
              >
                {l("Side-by-side", "Lado a lado")}
              </button>
              <button
                type="button"
                className="universal-hint-toggle"
                aria-pressed={photoLayout === "overlay"}
                onClick={() => setPhotoLayout("overlay")}
              >
                {l("Draw on photo", "Dibujar encima")}
              </button>
              <button
                type="button"
                className="universal-hint-toggle"
                aria-label={l("Remove photo", "Quitar foto")}
                onClick={() => clearPhoto(true)}
              >
                <X aria-hidden="true" />
                {l("Remove photo", "Quitar foto")}
              </button>
            </div>
          </div>
          {uploadedLines.length > 0 ? (
            <div className="board-uploaded-lines">
              {uploadedLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          ) : (
            <p className="board-prompt-text">
              {photoBusy
                ? l(
                    "Reading your problem photo… you can start drawing or ask for help right away.",
                    "Leyendo la foto de tu problema… ya puedes empezar a dibujar o pedir ayuda.",
                  )
                : l(
                    "Draw your steps next to the photo, or click Help me start for a hint on the first step.",
                    "Escribe tus pasos junto a la foto o pulsa Ayúdame a empezar para recibir una pista inicial.",
                  )}
            </p>
          )}
        </div>
      )}

      {activeLesson && (
        <div className="board-prompt">
          <div className="board-prompt-head">
            <span className="scan-topic-pill">{activeLesson.topic[es ? 1 : 0]}</span>
            {hintIndex < activeLesson.hints.length && (
              <button
                type="button"
                className="universal-hint-toggle"
                onClick={() => setHintIndex(hintIndex + 1)}
              >
                <Lightbulb aria-hidden="true" />
                {l("Hint", "Pista")} {hintIndex + 1} {l("of", "de")} {activeLesson.hints.length}
              </button>
            )}
          </div>
          <p className="board-prompt-text">{activeLesson.prompt[es ? 1 : 0]}</p>
          {hintIndex > 0 && (
            <div className="board-prompt-hints" aria-live="polite">
              {activeLesson.hints.slice(0, hintIndex).map((pair, i) => (
                <p key={i} className="hint-line">
                  {pair[es ? 1 : 0]}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="brushes">
        <button type="button" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}>
          <Pencil aria-hidden="true" />
          {l("Pen", "Lápiz")}
        </button>
        <button
          type="button"
          aria-pressed={tool === "highlighter"}
          onClick={() => setTool("highlighter")}
        >
          <Highlighter aria-hidden="true" />
          {l("Highlighter", "Resaltador")}
        </button>
        <button type="button" aria-pressed={tool === "eraser"} onClick={() => setTool("eraser")}>
          <Eraser aria-hidden="true" />
          {l("Eraser", "Borrador")}
        </button>
        <div className="board-swatches" role="group" aria-label={l("Ink color", "Color de tinta")}>
          {INK_COLORS.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              className="board-swatch"
              style={{ ["--swatch" as string]: swatch.hex }}
              aria-label={l(swatch.en, swatch.es)}
              aria-pressed={inkColor === swatch.hex && tool === "pen"}
              onClick={() => {
                setInkColor(swatch.hex);
                setTool("pen");
              }}
            />
          ))}
        </div>
        {!activeLesson && !uploadedPhoto && (
          <div className="board-guides" role="group" aria-label={l("Paper style", "Estilo de fondo")}>
            {FREE_GUIDES.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={freeGuide === g.id}
                onClick={() => setFreeGuide(g.id)}
              >
                {l(g.en, g.es)}
              </button>
            ))}
          </div>
        )}
      </div>

      <canvas
        width={WIDTH}
        height={HEIGHT}
        ref={canvas}
        aria-label={l("Write math here", "Escribe aquí")}
        onPointerDown={draw}
        onPointerMove={draw}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />

      <div className="actions">
        <button type="button" disabled={!count || busy} onClick={handleUndo}>
          <Undo2 aria-hidden="true" />
          {l("Undo", "Deshacer")}
        </button>
        <button type="button" disabled={!redoCount || busy} onClick={handleRedo}>
          <Redo2 aria-hidden="true" />
          {l("Redo", "Rehacer")}
        </button>
        <button type="button" disabled={!count || busy} onClick={handleClear}>
          {l("Clear", "Borrar todo")}
        </button>
        {canTutor && !judge && (
          <button type="button" disabled={!canAskCoach} onClick={askCoach}>
            <Sparkles aria-hidden="true" />
            {coachButtonLabel}
          </button>
        )}
        <button
          type="button"
          disabled={!count || busy}
          className="primary"
          onClick={() => {
            const source = canvas.current;
            if (!source) return;
            composite();
            source.toBlob((blob) => {
              if (blob && canvas.current === source) {
                scan(new File([blob], "work.png", { type: "image/png" }));
              }
            });
          }}
        >
          {l("Scan work", "Escanear")} <ScanLine aria-hidden="true" />
        </button>
      </div>

      {(coachAnalysis || busy || notice) && (
        <div className="board-coach-wrap">
          <div className="workspace-status">{notice}</div>
          {coachAnalysis && statusMeta && (
            <section
              className="board-coach"
              aria-label={l("Whiteboard AI coach", "Tutor IA de pizarra")}
            >
              <div className="universal-badges">
                <span className="universal-topic">
                  <Sparkles aria-hidden="true" />
                  {coachAnalysis.topic}
                </span>
                <span className={`universal-status universal-status--${statusMeta.cls}`}>
                  <statusMeta.Icon aria-hidden="true" />
                  {statusMeta.label}
                </span>
              </div>
              <p className="universal-summary">
                <RichText text={coachAnalysis.summary} />
              </p>
              <p className="board-coach-q">
                <RichText text={coachAnalysis.guidingQuestion} />
              </p>
              {coachLessonSteps.length > 0 && (
                <section
                  className="lesson-steps lesson-steps--compact"
                  aria-label={l("Step-by-step guide", "Guía paso a paso")}
                >
                  <div className="lesson-steps-head">
                    <small className="lesson-steps-title">
                      <Sparkles aria-hidden="true" />
                      {l("Step-by-step guide", "Guía paso a paso")}
                    </small>
                    <span className="lesson-steps-progress" aria-live="polite">
                      {l("Step", "Paso")} {visibleCoachSteps} {l("of", "de")}{" "}
                      {coachLessonSteps.length}
                    </span>
                  </div>
                  <ol className="lesson-steps-list">
                    {coachLessonSteps.slice(0, visibleCoachSteps).map((step, i) => (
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
                      </li>
                    ))}
                  </ol>
                  {visibleCoachSteps < coachLessonSteps.length && (
                    <div className="lesson-step-controls">
                      <button
                        type="button"
                        className="universal-hint-toggle"
                        onClick={() =>
                          setCoachStepCount((c) => Math.min(c + 1, coachLessonSteps.length))
                        }
                      >
                        {l("Next step", "Siguiente paso")}
                      </button>
                    </div>
                  )}
                </section>
              )}
              {coachAnalysis.hints.slice(0, coachHintLevel).map((h, i) => (
                <p key={i} className="hint-line">
                  <RichText text={h} />
                </p>
              ))}
              {coachHintLevel < coachAnalysis.hints.length && (
                <button
                  type="button"
                  className="universal-hint-toggle"
                  onClick={() => setCoachHintLevel(coachHintLevel + 1)}
                >
                  <Lightbulb aria-hidden="true" />
                  {l("Hint", "Pista")} {coachHintLevel + 1} {l("of", "de")}{" "}
                  {coachAnalysis.hints.length}
                </button>
              )}

              <div className="board-coach-thread" aria-live="polite">
                <small className="board-coach-thread-title">
                  <MessageSquare aria-hidden="true" />
                  {l("Ask about your drawing", "Pregunta sobre tu dibujo")}
                </small>
                {(coachHistory.length > 0 || (busy && coachPending)) && (
                  <div className="universal-messages">
                    {coachHistory.map((turn, i) => (
                      <div
                        key={i}
                        className={`universal-msg universal-msg--${turn.role}${
                          turn.status ? ` universal-msg--${turn.status}` : ""
                        }`}
                      >
                        <small>{turn.role === "student" ? l("You", "Tú") : l("AI coach", "Tutor IA")}</small>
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
                    {busy && coachPending && (
                      <div className="universal-msg universal-msg--student">
                        <small>{l("You", "Tú")}</small>
                        <p>
                          <RichText text={coachPending} />
                        </p>
                      </div>
                    )}
                  </div>
                )}
                <div className="universal-starters">
                  <button
                    type="button"
                    className="universal-starter-chip"
                    disabled={busy}
                    onClick={() =>
                      sendCoachFollowUp(
                        l("Am I on the right track?", "¿Voy por buen camino?"),
                      )
                    }
                  >
                    {l("Am I on the right track?", "¿Voy por buen camino?")}
                  </button>
                  <button
                    type="button"
                    className="universal-starter-chip"
                    disabled={busy}
                    onClick={() =>
                      sendCoachFollowUp(
                        l("What should I draw next?", "¿Qué debería dibujar ahora?"),
                      )
                    }
                  >
                    {l("What should I draw next?", "¿Qué debería dibujar ahora?")}
                  </button>
                </div>
                <form
                  className="universal-followup-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = coachQuestion.trim();
                    if (!trimmed || busy) return;
                    setCoachQuestion("");
                    sendCoachFollowUp(trimmed);
                  }}
                >
                  <input
                    aria-label={l("Ask the whiteboard coach", "Pregunta al tutor de pizarra")}
                    placeholder={coachAnalysis.nextStepPrompt.replace(/`/g, "")}
                    maxLength={1000}
                    value={coachQuestion}
                    disabled={busy}
                    onChange={(e) => setCoachQuestion(e.target.value)}
                  />
                  <button className="primary shrink-0" disabled={busy || !coachQuestion.trim()}>
                    <Send aria-hidden="true" />
                    {l("Send", "Enviar")}
                  </button>
                </form>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
