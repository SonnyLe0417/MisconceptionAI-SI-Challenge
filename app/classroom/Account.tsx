"use client";

import { useEffect, useState } from "react";
import { GraduationCap, Users } from "lucide-react";
import { useLanguage } from "../locale";
import type { Profile } from "../../lib/profile";
import { classroomRequest, value, type Run } from "./client";

export type Session = { configured: boolean; registration: boolean; signedIn?: boolean; profile?: Profile | null; localEmailInbox?: string };

export function AccountForm({ session, busy, run, refresh, notice, initialMode = "signin" }: {
  session: Session; busy: boolean; run: Run; refresh: () => Promise<void>; notice: (message: string) => void;
  initialMode?: "signin" | "signup";
}) {
  const { l } = useLanguage();
  const [mode, setMode] = useState<"signin" | "signup" | "verify" | "recover" | "reset">(
    session.registration ? initialMode : "signin",
  );
  const [email, setEmail] = useState("");
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("authError");
    if (!authError) return;
    const messages: Record<string, string> = {
      provider: l(
        "Google sign-in was cancelled or denied. Please try again or use email.",
        "Se canceló o rechazó el inicio de sesión con Google. Inténtalo de nuevo o usa tu correo.",
      ),
      missing_code: l(
        "Google sign-in did not return a login code. Check your Supabase Redirect URLs and try again.",
        "Google no devolvió un código de acceso. Revisa las URL de redirección en Supabase e inténtalo de nuevo.",
      ),
      exchange: l(
        "Google sign-in session could not be verified. Please try again (cookies must be enabled) or use email.",
        "No se pudo verificar la sesión de Google. Inténtalo de nuevo (con cookies habilitadas) o usa tu correo.",
      ),
      google: l(
        "Google sign-in could not be completed. Please try again or use email.",
        "No se pudo completar el inicio de sesión con Google. Inténtalo de nuevo o usa tu correo.",
      ),
    };
    notice(messages[authError] ?? messages.google);
    params.delete("authError");
    const cleanQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", cleanUrl);
    // Only check the callback query flag on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  function switchMode(next: typeof mode) {
    notice("");
    setMode(next);
  }
  function codeNotice(emailMessage: string) {
    notice(session.localEmailInbox ? l("Code requested.", "Código solicitado.") : emailMessage);
  }
  function submit(fields: FormData) {
    return run(async () => {
      if (mode === "recover") {
        await classroomRequest("recover", { email });
        setMode("reset");
        setSeconds(60);
        codeNotice(l("If the account exists, a recovery code will arrive by email.", "Si la cuenta existe, recibirás un código de recuperación por correo."));
      } else if (mode === "signup") {
        await classroomRequest("signup", { email, password: value(fields, "password") });
        setMode("verify");
        setSeconds(60);
        codeNotice(l("Check your email for a verification code.", "Busca el código de verificación en tu correo."));
      } else if (mode === "reset") {
        await classroomRequest("reset", { email, code: value(fields, "code"), password: value(fields, "password") });
        setMode("signin");
        notice(l("Password changed. Sign in with your new password.", "Contraseña cambiada. Inicia sesión con tu nueva contraseña."));
      } else {
        await classroomRequest(mode, {
          email,
          ...(mode === "verify" ? { code: value(fields, "code") } : { password: value(fields, "password") }),
        });
        await refresh();
      }
    });
  }
  const title = {
    signin: l("Sign in", "Iniciar sesión"),
    signup: l("Create an account", "Crear una cuenta"),
    verify: l("Verify your email", "Verifica tu correo"),
    recover: l("Recover your account", "Recupera tu cuenta"),
    reset: l("Set a new password", "Elige una nueva contraseña"),
  }[mode];
  return (
    <section className="card learning-panel auth-card">
      <div className="auth-card-head">
        <h2>{title}</h2>
        {(mode === "signin" || mode === "signup") && (
          <p className="auth-subtitle">
            {l(
              "Save your worksheets, track mastery, and unlock guided classroom tools.",
              "Guarda tus hojas, sigue tu dominio y desbloquea herramientas de clase.",
            )}
          </p>
        )}
      </div>
      {session.registration && (mode === "signin" || mode === "signup") && (
        <div
          className="auth-mode-tabs"
          role="group"
          aria-label={l("Account mode", "Modo de cuenta")}
        >
          <button
            type="button"
            disabled={busy}
            aria-pressed={mode === "signin"}
            onClick={() => switchMode("signin")}
          >
            {l("Sign in", "Iniciar sesión")}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={mode === "signup"}
            onClick={() => switchMode("signup")}
          >
            {l("Create account", "Crear cuenta")}
          </button>
        </div>
      )}
      {session.localEmailInbox && mode !== "signin" && <p className="learning-mail-note">
        {l("This preview sends codes to a local test inbox.", "Esta versión de prueba envía los códigos a un buzón local.")}{" "}
        <a href={session.localEmailInbox} target="_blank" rel="noreferrer">{l("Open the local email inbox", "Abrir el buzón local")}</a>
      </p>}
      {(mode === "signin" || mode === "signup") && (
        <>
          <button
            type="button"
            className="google-auth-btn"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const destination = new URLSearchParams(window.location.search).get("next");
                const res = await classroomRequest<{ url: string }>("oauth-google", {
                  next: destination === "/library" || destination === "/profile"
                    ? "/classroom?next=" + destination : "/classroom",
                });
                if (res.url) window.location.assign(res.url);
              })
            }
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            {l("Continue with Google", "Continuar con Google")}
          </button>
          <div className="auth-divider" aria-hidden="true">
            <span>{l("OR", "O")}</span>
          </div>
        </>
      )}
      <form key={mode} onSubmit={(event) => { event.preventDefault(); void submit(new FormData(event.currentTarget)); }}>
        <fieldset disabled={busy} className="learning-fields">
          <label>
            {l("Email", "Correo electrónico")}
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder={l("name@school.edu", "nombre@escuela.edu")}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {(mode === "verify" || mode === "reset") && (
            <label>
              {l("Email code", "Código de correo")}
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                placeholder="123456"
                required
              />
            </label>
          )}
          {(mode === "signin" || mode === "signup" || mode === "reset") && (
            <label>
              {mode === "reset" ? l("New password", "Nueva contraseña") : l("Password", "Contraseña")}
              <input
                name="password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder={mode === "signin" ? "••••••••" : l("At least 10 characters", "Mínimo 10 caracteres")}
                required
                minLength={mode === "signin" ? 1 : 10}
                maxLength={72}
              />
            </label>
          )}
          <button className="primary auth-submit">{busy ? l("Please wait…", "Espera un momento…") : title}</button>
        </fieldset>
      </form>
      <div className="auth-footer-links">
        {mode !== "signin" && (
          <button type="button" disabled={busy} onClick={() => switchMode("signin")}>
            {l("Back to sign in", "Volver al inicio de sesión")}
          </button>
        )}
        {mode === "signin" && (
          <>
            <button type="button" onClick={() => switchMode("recover")} disabled={busy}>
              {l("Forgot password", "Olvidé mi contraseña")}
            </button>
            <button type="button" onClick={() => switchMode("verify")} disabled={busy}>
              {l("Enter verification code", "Ingresar código de verificación")}
            </button>
          </>
        )}
        {(mode === "verify" || mode === "reset") && (mode === "reset" || session.registration) && (
          <button
            type="button"
            disabled={busy || !email || seconds > 0}
            onClick={() =>
              void run(async () => {
                await classroomRequest(mode === "verify" ? "resend" : "recover", { email });
                setSeconds(60);
                codeNotice(l("Check your email for a new code.", "Busca el nuevo código en tu correo."));
              })
            }
          >
            {seconds ? l(`Resend in ${seconds}s`, `Reenviar en ${seconds} s`) : l("Resend code", "Reenviar código")}
          </button>
        )}
      </div>
    </section>
  );
}

export function Onboard({ busy, run, refresh }: { busy: boolean; run: Run; refresh: () => Promise<void> }) {
  const { l } = useLanguage();
  const [role, setRole] = useState<"" | "student" | "teacher">("");
  return (
    <section className="card learning-panel auth-card onboard-card">
      <div className="auth-card-head">
        <h2>{l("Choose your account role", "Elige tu rol")}</h2>
        <p className="auth-subtitle">
          {l(
            "Tell us how you’ll use MisconceptionAI so we can tailor your workspace.",
            "Cuéntanos cómo usarás MisconceptionAI para adaptar tu espacio.",
          )}
        </p>
      </div>
      <div className="role-card-grid" role="group" aria-label={l("Select role", "Seleccionar rol")}>
        <button
          type="button"
          className="role-card"
          aria-pressed={role === "student"}
          disabled={busy}
          onClick={() => setRole("student")}
        >
          <span className="role-card-icon" aria-hidden="true">
            <GraduationCap size={20} />
          </span>
          <strong>{l("Student", "Estudiante")}</strong>
          <small>
            {l("Solve problems & save private worksheets", "Resuelve problemas y guarda hojas privadas")}
          </small>
        </button>
        <button
          type="button"
          className="role-card"
          aria-pressed={role === "teacher"}
          disabled={busy}
          onClick={() => setRole("teacher")}
        >
          <span className="role-card-icon" aria-hidden="true">
            <Users size={20} />
          </span>
          <strong>{l("Teacher", "Docente")}</strong>
          <small>
            {l("Create classes & spot student misconceptions", "Crea clases y detecta errores conceptuales")}
          </small>
        </button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run(async () => {
            await classroomRequest("onboard", {
              role: value(fields, "role"),
              name: value(fields, "name"),
            });
            await refresh();
          });
        }}
      >
        <fieldset disabled={busy} className="learning-fields">
          <label>
            {l("Display name", "Nombre visible")}
            <input
              name="name"
              required
              maxLength={80}
              autoComplete="nickname"
              placeholder={l("e.g. Alex Rivera", "ej. Alex Rivera")}
            />
          </label>
          <label className="onboard-role-select">
            {l("Account role", "Rol de la cuenta")}
            <select
              name="role"
              required
              value={role}
              onChange={(event) => setRole(event.target.value as "" | "student" | "teacher")}
            >
              <option value="" disabled>
                {l("Choose a role", "Elige un rol")}
              </option>
              <option value="teacher">{l("Teacher", "Docente")}</option>
              <option value="student">{l("Student", "Estudiante")}</option>
            </select>
          </label>
          <button className="primary auth-submit">{l("Continue", "Continuar")}</button>
        </fieldset>
      </form>
    </section>
  );
}

export function AccountSettings({ profile, busy, run, refresh, notice }: {
  profile: Profile; busy: boolean; run: Run; refresh: () => Promise<void>; notice: (message: string) => void;
}) {
  const { l } = useLanguage();
  const [confirm, setConfirm] = useState(profile.deleting);
  const action = (name: string, fields: FormData, message: string) =>
    void run(async () => {
      await classroomRequest(name, Object.fromEntries(fields));
      notice(message);
      if (name !== "password") await refresh();
    });
  return <section className="card learning-panel">
    <h2>{l("Account settings", "Configuración de la cuenta")}</h2>
    {!profile.deleting && <>
      <form className="mt-4" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        void run(async () => {
          await classroomRequest("password", Object.fromEntries(fields));
          form.reset();
          notice(l("Password changed.", "Contraseña cambiada."));
        });
      }}>
        <fieldset disabled={busy} className="learning-fields">
          <label>{l("Current password", "Contraseña actual")}<input type="password" name="password" required maxLength={72} autoComplete="current-password" /></label>
          <label>{l("New password", "Nueva contraseña")}<input type="password" name="nextPassword" required minLength={10} maxLength={72} autoComplete="new-password" /></label>
          <button>{l("Change password", "Cambiar contraseña")}</button>
        </fieldset>
      </form>
    </>}
    {!confirm ? <button className="mt-4" disabled={busy} onClick={() => setConfirm(true)}>{l("Delete account", "Eliminar cuenta")}</button> : (
      <form className="mt-4" onSubmit={(event) => { event.preventDefault(); action("delete", new FormData(event.currentTarget), l("Your account has been deleted.", "Se eliminó tu cuenta.")); }}>
        <fieldset disabled={busy} className="learning-fields">
          <legend>{profile.deleting ? l("Finish deleting your account", "Termina de eliminar tu cuenta") : l("Permanently delete your account", "Elimina tu cuenta de forma permanente")}</legend>
          <p>{profile.role === "teacher" ? l("This removes your classrooms, assignments, and classroom submissions. Students keep independent work.", "Se eliminan tus clases, tareas y entregas. Los estudiantes conservan su trabajo independiente.") : l("This removes your private worksheets, progress, and classroom submissions.", "Se eliminan tus hojas privadas, tu progreso y tus entregas de clase.")}</p>
          <label>{l("Current password for deletion", "Contraseña actual para eliminar la cuenta")}<input type="password" name="password" required maxLength={72} autoComplete="current-password" /></label>
          <label>{l("Type DELETE to confirm", "Escribe DELETE para confirmar")}<input name="confirmation" pattern="DELETE" maxLength={6} required /></label>
          <div className="actions"><button>{l("Confirm deletion", "Confirmar eliminación")}</button>{!profile.deleting && <button type="button" onClick={() => setConfirm(false)}>{l("Cancel", "Cancelar")}</button>}</div>
        </fieldset>
      </form>
    )}
  </section>;
}
