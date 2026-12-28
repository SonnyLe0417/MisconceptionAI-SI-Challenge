"use client";
import type { Match } from "../lib/classifier";
import { useState, useEffect, createContext, useContext, useRef } from "react";
import {
  ScanLine,
  ChartNoAxesColumn,
  ChevronDown,
  Layers,
  LibraryBig,
  LogIn,
  Menu,
  Users,
  X,
} from "lucide-react";
import { Language, useLanguage } from "./locale";
import { ShieldCheck } from "lucide-react";
import { AccountMenu } from "./AccountMenu";
import { useAccount } from "./AccountState";
import { DisplayPreferences } from "./DisplaySettings";
import { usePathname } from "next/navigation";
import { tourEvent } from "../lib/tourEvent";
import { read, save } from "../lib/device";
export { MathLine } from "./MathRenderer";
import type { analytics } from "../lib/db";
import { classroomSession, hintStartSchema, responses, universalAnalysis, universalFollowUp, workedSolutionSchema } from "../lib/responses";
import type { Report } from "../lib/evaluation";
import type { z } from "zod";
type Responses = {
  evaluate: Report;
  scan: { lines: { latex: string; confidence?: number }[]; topic?: string; kind?: "steps" | "problem" };
  transcribe: {
    lines: { latex: string; confidence?: number }[];
    topic?: string;
    kind?: "steps" | "problem";
    imageType?: "problem_only" | "problem_with_work";
    problemText?: string;
    studentSteps?: string[];
    questions: { number: number; text: string }[];
    detectedProblems?: { number: string; text: string }[];
    demoFallback?: boolean;
  };
  "hint-start": z.infer<typeof hintStartSchema>;
  "solve-first": z.infer<typeof workedSolutionSchema>;
  "check-steps": z.infer<typeof universalAnalysis>;
  diagnose: {
    match?: Match;
    uncertain: boolean;
    taxonomyId: string;
    passed: boolean;
    id: string;
    index: number;
    skill: number;
    question: string;
    hints: string[];
  };
  tutor: z.infer<typeof universalAnalysis>;
  "tutor-followup": z.infer<typeof universalFollowUp>;
  "verify-step": { valid: boolean };
  "teacher/analytics": Awaited<ReturnType<typeof analytics>>;
  "teacher/warmup": { items: { latex: string; question: string; skillName?: string }[] };
};
export const Room = createContext({
  code: "DEMO",
  demo: true,
  canScan: false,
  canTutor: false,
  judge: false,
  ready: false,
  scope: "demo",
  accounts: false,
});
export function Shell({ children }: { children: React.ReactNode }) {
  const { session: account } = useAccount();
  const path = usePathname(),
    [session, setSession] = useState<ReturnType<typeof classroomSession.parse>>(
      { member: null, connected: false },
    ),
    [ready, setReady] = useState(false),
    [membershipError, setMembershipError] = useState(""),
    [membershipBusy, setMembershipBusy] = useState(false),
    [open, toggle] = useState(false);
  const [es, spanish] = useState(false),
    [contrast, dark] = useState(false),
    [large, zoom] = useState(false),
    [judge, tour] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const roomSwitcherRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const l = (a: string, b: string) => (es ? b : a);
  useEffect(() => {
    spanish(read("lang") === "es");
    dark(read("contrast") === "1");
    zoom(read("large") === "1");
    tour(isJudge());
    if (isJudge()) {
      setReady(true);
      return;
    }
    const controller = new AbortController();
    fetch("/api/classroom/session", {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
    })
      .then((r) => r.json())
      .then((value) => {
        if (!controller.signal.aborted) setSession(classroomSession.parse(value));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setReady(true);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    setNavigationOpen(false);
    toggle(false);
  }, [path]);
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (roomSwitcherRef.current && !roomSwitcherRef.current.contains(event.target)) {
        toggle(false);
      }
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setNavigationOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
  useEffect(() => {
    document.documentElement.lang = es ? "es" : "en";
    document.documentElement.classList.toggle("contrast", contrast);
    document.documentElement.classList.toggle("largeText", large);
  }, [es, contrast, large]);
  const code = judge ? "DEMO" : (session.member?.room ?? "DEMO");
  const studentLibrary = !judge && account?.signedIn && account.profile?.role === "student" && !account.profile.deleting;
  const navigation = [
    { label: l("Workspace", "Espacio de trabajo"), Icon: ScanLine, href: judge ? "/workspace?judge=1" : "/workspace" },
    { label: l("Classroom", "Clase"), Icon: ChartNoAxesColumn, href: judge ? "/teacher?judge=1" : "/classroom" },
    ...(studentLibrary ? [{ label: l("Library", "Biblioteca"), Icon: LibraryBig, href: "/library" }] : []),
    { label: l("Impact", "Impacto"), Icon: ShieldCheck, href: "/impact" },
  ];
  async function changeMembership(action: "join" | "leave", data: object) {
    if (membershipBusy) return;
    setMembershipBusy(true);
    setMembershipError("");
    try {
      const response = await fetch("/api/classroom/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error();
      location.reload();
    } catch {
      setMembershipError(
        l(
          "Could not change classrooms. Check your credential or try again later.",
          "No se pudo cambiar de clase. Comprueba la credencial o inténtalo de nuevo.",
        ),
      );
      setMembershipBusy(false);
    }
  }
  return (
    <Language.Provider value={es}>
      <DisplayPreferences.Provider value={{ contrast, large,
        setSpanish: (value) => { spanish(value); save("lang", value ? "es" : "en"); },
        setContrast: (value) => { dark(value); save("contrast", value ? "1" : "0"); },
        setLarge: (value) => { zoom(value); save("large", value ? "1" : "0"); },
      }}>
      <Room.Provider
        value={{
          code,
          demo: judge || (!(session.member && session.connected) && !session.canTutor && !session.canScan),
          canScan: !judge && (Boolean(session.canScan) || Boolean(session.member && session.connected)),
          canTutor: !judge && (Boolean(session.canTutor) || Boolean(session.member && session.connected)),
          judge,
          scope: judge ? "judge" : (session.member?.scope ?? "demo"),
          accounts: !judge && Boolean(session.accounts),
          ready,
        }}
      >
        <a className="skip" href="#content">
          {l("Skip to content", "Ir al contenido")}
        </a>
        <header ref={headerRef} className={path === "/" ? "site-header site-header--home" : "site-header"} onKeyDown={(event) => {
          if (event.key === "Escape" && navigationOpen && !event.defaultPrevented) {
            setNavigationOpen(false);
            navigationToggle.current?.focus();
          }
        }}>
          <div className="wrap site-header-inner">
            <a href="/" className="brand">
              <Layers aria-hidden="true" />
              MisconceptionAI
            </a>
            <button className="site-nav-toggle" type="button" ref={navigationToggle}
              aria-label={l("Main menu", "Menú principal")} aria-controls="main-navigation" aria-expanded={navigationOpen}
              onClick={() => setNavigationOpen(!navigationOpen)}>
              {navigationOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
            <nav id="main-navigation" aria-label={l("Main", "Principal")} data-open={navigationOpen}>
              {navigation.map(
                ({ label, Icon, href }) => {
                  const active = path === href.split("?")[0] || href === "/library" && path.startsWith("/library/") ||
                    ((href === "/classroom" || judge && href.startsWith("/teacher")) && path === "/teacher");
                  return (
                    <a
                      key={href}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={active ? "active" : ""}
                    >
                      <Icon aria-hidden="true" />
                      {label}
                    </a>
                  );
                },
              )}
            </nav>
            <div className="profile-header-tools">
            {path !== "/" && path !== "/profile" && path !== "/settings" && !judge && !session.accounts && <div ref={roomSwitcherRef} className="room-switcher relative">
              <button
                className="room"
                title={code === "DEMO" ? (judge ? l("Sample class", "Clase de ejemplo") : l("Join class", "Unirse a clase")) : l("Class ", "Clase ") + code}
                aria-expanded={open}
                onClick={() => toggle(!open)}
              >
                <Users />
                <span title={code}>
                  {code === "DEMO"
                    ? (judge ? l("Sample class", "Clase de ejemplo") : l("Join class", "Unirse a clase"))
                    : l("Class ", "Clase ") + code}
                </span>
                <ChevronDown />
              </button>
              {open && (
                <form
                  className="room-panel card absolute right-0 top-12 z-10 w-64"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") toggle(false);
                  }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = new FormData(e.currentTarget);
                    void changeMembership("join", {
                      room: String(fields.get("room")).trim().toUpperCase(),
                      credential: String(fields.get("credential")).trim(),
                    });
                  }}
                >
                  <label>
                    {l("Class code", "Código de clase")}
                    <input
                      name="room"
                      required
                      pattern="[a-zA-Z0-9\-]{1,20}"
                      defaultValue={code === "DEMO" ? "" : code}
                    />
                  </label>
                  <label>
                    {l("Membership credential", "Credencial de miembro")}
                    <input
                      name="credential"
                      type="password"
                      autoComplete="off"
                      required
                      maxLength={43}
                    />
                  </label>
                  <small>
                    {l(
                      "Use the credential provided by your classroom administrator.",
                      "Usa la credencial que te dio el administrador de tu clase.",
                    )}
                  </small>
                  {membershipError && <p role="alert">{membershipError}</p>}
                  <button
                    className="primary mt-2"
                    disabled={membershipBusy || !ready}
                  >
                    {l("Join classroom", "Unirse a la clase")}
                  </button>
                  {session.member && (
                    <button
                      type="button"
                      disabled={membershipBusy}
                      onClick={() => void changeMembership("leave", {})}
                    >
                      {l("Leave classroom", "Salir de la clase")}
                    </button>
                  )}
                </form>
              )}
            </div>}
            {judge && <a className="profile-demo-exit" href={path === "/teacher" ? "/" : path}>{l("Exit walkthrough", "Salir del recorrido")}</a>}
            {!judge && !account?.signedIn && (
              <a className="header-login-btn" href="/classroom">
                <LogIn size={16} aria-hidden="true" />
                <span>{l("Log in", "Iniciar sesión")}</span>
              </a>
            )}
            <AccountMenu judge={judge} />
            </div>
          </div>
        </header>
        <main id="content" className={path === "/" ? "wrap landing-main" : "wrap"}>
          {children}
        </main>
      </Room.Provider>
      </DisplayPreferences.Provider>
    </Language.Provider>
  );
}
export function isJudge() {
  return (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("judge") === "1"
  );
}
export function useApi() {
  const { es, l } = useLanguage();
  const { code, demo, canScan, canTutor, judge, scope, ready, accounts } = useContext(Room),
    [busy, set] = useState(false),
    [error, warn] = useState("");
  const latest = useRef(0),
    activeSubmission = useRef<number | null>(null),
    request = useRef<AbortController | null>(null),
    retry = useRef<(() => void) | null>(null);
  const [pathName, pathSet] = useState(""),
    [phase, stage] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => stage((i) => Math.min(i + 1, 2)), 1400);
    return () => clearInterval(timer);
  }, [busy]);
  const messages: Record<string, string[]> = {
    evaluate: ["Testing sample work…", "Checking classifications…"],
    scan: ["Reading your photo…", "Organizing equations & questions…"],
    transcribe: ["Reading image…", "Detecting problems…", "Checking for handwritten work…"],
    "hint-start": ["Reading the problem…", "Preparing a starting prompt…"],
    "solve-first": ["Solving step by step…", "Double-checking every step…", "Writing clear explanations…"],
    "check-steps": ["Checking alignment with problem…", "Verifying steps…", "Writing Socratic feedback…"],
    diagnose: [
      "Checking Step 1…",
      "Comparing steps…",
      "Isolating the misconception…",
    ],
    tutor: [
      "Reading every line…",
      "Checking the math & reasoning…",
      "Writing guided feedback…",
    ],
    "tutor-followup": ["Checking your message…", "Preparing guidance…"],
    "verify-step": ["Checking your revision…"],
    "teacher/analytics": ["Gathering class totals…", "Preparing charts…"],
    "teacher/warmup": ["Building a warm-up…"],
  };
  const steps = messages[pathName] || ["Preparing…"];
  function cancel() {
    latest.current++;
    request.current?.abort();
    request.current = null;
    activeSubmission.current = null;
    retry.current = null;
    set(false);
    warn("");
  }

  async function run<K extends keyof Responses>(
    path: K,
    data: object,
    done: (r: Responses[K]) => void,
    onError?: (status: number, message: string) => boolean,
  ) {
    const writes =
      path === "diagnose" || path === "verify-step" || path === "tutor" || path === "check-steps" || path === "hint-start" || path === "solve-first" || path === "tutor-followup";
    if (writes && activeSubmission.current !== null) return;
    const version = ++latest.current;
    if (writes) activeSubmission.current = version;
    const controller = new AbortController();
    request.current = controller;
    retry.current = null;
    stage(0);
    pathSet(path);
    set(true);
    warn("");
    try {
      const res = await fetch("/api/" + path, {
        method: "POST",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(
            path === "diagnose" ? 40000 : path === "scan" || path === "transcribe" || path === "tutor" || path === "check-steps" || path === "tutor-followup" ? 32000 : 25000,
          ),
        ]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classCode: code,
          judge: isJudge(),
          ...(isJudge() && path.startsWith("teacher/")
            ? { event: tourEvent() }
            : {}),
          ...data,
        }),
      });
      const r: unknown = await res.json().catch(() => null);
      if (version !== latest.current) return;
      if (!res.ok) {
        const message =
          r &&
          typeof r === "object" &&
          "error" in r &&
          typeof r.error === "string"
            ? r.error
            : "Please try again.";
        if (onError) {
          if (activeSubmission.current === version) activeSubmission.current = null;
          if (onError(res.status, message)) return;
        }
        if (res.status >= 500 || res.status === 408 || res.status === 429)
          retry.current = () => run(path, data, done, onError);
        warn(message);
        return;
      }
      const parsed = responses[path].safeParse(r);
      if (!parsed.success) throw new Error("Unexpected API response");
      done(parsed.data as Responses[K]);
    } catch (e) {
      if (version === latest.current) {
        retry.current = () => run(path, data, done, onError);
        warn(
          "We couldn’t reach the server. Check your connection and try again.",
        );
      }
    } finally {
      if (activeSubmission.current === version) activeSubmission.current = null;
      if (version === latest.current) {
        request.current = null;
        set(false);
      }
    }
  }
  return {
    code,
    scope,
    accounts,
    ready,
    demo,
    canScan,
    canTutor,
    judge,
    busy,
    run,
    cancel,
    warn,
    notice: (
      <div role="status">
        {busy ? (
          <div className="skeleton">
            {es
              ? (
                  {
                    evaluate: "Evaluando casos…",
                    scan: "Leyendo la foto…",
                    transcribe: "Leyendo imagen… Detectando problemas…",
                    "hint-start": "Preparando una pista inicial…",
                    "solve-first": "Resolviendo el problema paso a paso…",
                    "check-steps": "Comprobando alineación y verificando pasos…",
                    diagnose: [
                      "Verificando los pasos…",
                      "Comparando los pasos…",
                      "Clasificando el error…",
                    ][phase],
                    tutor: [
                      "Leyendo cada línea…",
                      "Revisando las matemáticas y el razonamiento…",
                      "Preparando comentarios guiados…",
                    ][phase],
                    "tutor-followup": "Preparando orientación…",
                    "verify-step": "Comprobando tu cambio…",
                    "teacher/analytics": "Preparando gráficos…",
                    "teacher/warmup": "Preparando la actividad…",
                  } as Record<string, string>
                )[pathName]
              : steps[Math.min(phase, steps.length - 1)]}
          </div>
        ) : (
          error && (
            <>
              {es
                ? error.startsWith("Enter one")
                  ? "Escribe un número o cálculo válido. Revisa los paréntesis y denominadores."
                  : error.startsWith("Demo supports")
                    ? `La demo admite aritmética y ecuaciones lineales con una variable. Revisa la línea ${error.match(/\d+/)?.[0] ?? ""}.`
                    : "No se pudo procesar la solicitud. Inténtalo de nuevo."
                : error}
              {retry.current && (
                <button onClick={() => retry.current?.()}>
                  {l("Retry", "Reintentar")}
                </button>
              )}
            </>
          )
        )}
      </div>
    ),
  };
}
