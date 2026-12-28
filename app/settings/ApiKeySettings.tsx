"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { useLanguage } from "../locale";

type KeyStatus = {
  configured: boolean;
  provider: "gemini" | "openai" | null;
  last4: string | null;
  scope: "account" | "guest";
  publicScans: {
    limit: number;
    used: number;
    remaining: number;
    resetsAt: string;
  };
};

export function ApiKeySettings() {
  const { l } = useLanguage();
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [provider, setProvider] = useState<"gemini" | "openai">("gemini");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/user-key", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load key status");
        return res.json();
      })
      .then((data: KeyStatus) => {
        if (!active) return;
        setStatus(data);
        if (data.provider) setProvider(data.provider);
      })
      .catch(() => {
        if (!active) return;
        setError(
          l(
            "Could not load API key status right now. Refresh to try again.",
            "No se pudo cargar el estado de la clave API. Recarga para intentarlo de nuevo.",
          ),
        );
      });
    return () => {
      active = false;
    };
  }, [l]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim() || busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/user-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey: apiKey.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || l("Could not save API key.", "No se pudo guardar la clave API."));
      }
      setStatus(data);
      setApiKey("");
      setMessage(
        l(
          "Your API key is encrypted and saved on the server. You now have unlimited scans.",
          "Tu clave API está cifrada y guardada en el servidor. Ahora tienes escaneos ilimitados.",
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : l("Could not save API key.", "No se pudo guardar la clave API."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/user-key", { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || l("Could not remove API key.", "No se pudo quitar la clave API."));
      }
      setStatus(data);
      setMessage(
        l(
          "API key removed. Scans now use the public key (3 scans per day).",
          "Clave API eliminada. Ahora se usa la clave pública (3 escaneos por día).",
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : l("Could not remove API key.", "No se pudo quitar la clave API."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card learning-panel" aria-label={l("AI API Key", "Clave API de IA")}>
      <h2 style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <KeyRound aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0 }} />
        {l("Your AI API Key", "Tu clave API de IA")}
      </h2>
      <p>
        {l(
          "The public server key is limited to 3 image scans per day. Add your own free Google Gemini or OpenAI API key for unlimited scans. Keys are encrypted with AES-256-GCM and stored on the server.",
          "La clave pública del servidor está limitada a 3 escaneos de imágenes por día. Añade tu propia clave gratuita de Google Gemini u OpenAI para escaneos ilimitados. Las claves se cifran con AES-256-GCM y se guardan en el servidor.",
        )}
      </p>

      {status && (
        <div
          role="status"
          style={{
            marginTop: 12,
            marginBottom: 12,
            padding: "10px 14px",
            borderRadius: 10,
            border: status.configured ? "1px solid #1f5f46" : "1px solid var(--line-strong)",
            background: status.configured ? "#edf7f1" : "var(--ground)",
            color: status.configured ? "#13412f" : "var(--ink)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <span>
            <ShieldCheck aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px", marginRight: 6 }} />
            {status.configured ? (
              <>
                <strong>
                  {status.provider === "gemini" ? "Google Gemini" : "OpenAI"}
                </strong>{" "}
                · ••••{status.last4} ·{" "}
                {l("Stored encrypted on server (Unlimited scans)", "Guardada cifrada en el servidor (Escaneos ilimitados)")}
              </>
            ) : (
              <>
                {l("Using public key:", "Usando clave pública:")}{" "}
                <strong>
                  {l(
                    `${status.publicScans.remaining} of ${status.publicScans.limit} free scans left today`,
                    `${status.publicScans.remaining} de ${status.publicScans.limit} escaneos gratuitos hoy`,
                  )}
                </strong>
              </>
            )}
          </span>
          {status.configured && (
            <button type="button" onClick={() => void remove()} disabled={busy}>
              <Trash2 aria-hidden="true" style={{ width: 15, height: 15 }} />{" "}
              {l("Remove key", "Quitar clave")}
            </button>
          )}
        </div>
      )}

      <form onSubmit={(e) => void save(e)} style={{ display: "grid", gap: 12, marginTop: 10 }}>
        <label style={{ display: "grid", gap: 4 }}>
          <span>{l("Provider", "Proveedor")}</span>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as "gemini" | "openai")}
            disabled={busy}
          >
            <option value="gemini">{l("Google Gemini (Recommended · Free tier)", "Google Gemini (Recomendado · Gratis)")}</option>
            <option value="openai">OpenAI</option>
          </select>
        </label>

        <label style={{ display: "grid", gap: 4 }}>
          <span>{l("API key", "Clave API")}</span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={provider === "gemini" ? "AIza..." : "sk-..."}
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
          />
        </label>

        <div className="actions">
          <button type="submit" className="primary" disabled={busy || apiKey.trim().length < 16}>
            {busy ? l("Saving…", "Guardando…") : l("Save API Key", "Guardar clave API")}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="learning-error" style={{ marginTop: 10 }}>{error}</p>}
      {message && <p role="status" style={{ marginTop: 10 }}>{message}</p>}

      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>
          {l("Step-by-step: How to create and add your own API key", "Paso a paso: Cómo crear y añadir tu propia clave API")}
        </summary>
        <div style={{ display: "grid", gap: 14, marginTop: 12, lineHeight: 1.55 }}>
          <div>
            <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
              {l("Option 1: Free Google Gemini API Key (Recommended)", "Opción 1: Clave API gratuita de Google Gemini (Recomendado)")}
            </h3>
            <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>
              <li>
                {l("Open ", "Abre ")}{" "}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer noopener" style={{ textDecoration: "underline" }}>
                  aistudio.google.com/apikey
                </a>{" "}
                {l("and sign in with your Google account.", "e inicia sesión con tu cuenta de Google.")}
              </li>
              <li>{l("Click \"Create API key\".", "Haz clic en \"Create API key\".")}</li>
              <li>{l("Copy the generated key (it starts with AIza).", "Copia la clave generada (empieza por AIza).")}</li>
              <li>{l("Select \"Google Gemini\" above, paste your key into the API key field, and click \"Save API Key\".", "Selecciona \"Google Gemini\" arriba, pega tu clave y pulsa \"Guardar clave API\".")}</li>
              <li>{l("Return to Workspace — your scans are now unlimited and use your own key.", "Vuelve al Espacio de trabajo: tus escaneos ahora son ilimitados con tu propia clave.")}</li>
            </ol>
          </div>
          <div>
            <h3 style={{ margin: "0 0 6px", fontSize: "1rem" }}>
              {l("Option 2: OpenAI API Key", "Opción 2: Clave API de OpenAI")}
            </h3>
            <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>
              <li>
                {l("Open ", "Abre ")}{" "}
                <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer noopener" style={{ textDecoration: "underline" }}>
                  platform.openai.com/api-keys
                </a>{" "}
                {l("and sign in.", "e inicia sesión.")}
              </li>
              <li>{l("Click \"Create new secret key\" and copy the key (it starts with sk-).", "Haz clic en \"Create new secret key\" y cópiala (empieza por sk-).")}</li>
              <li>{l("Select \"OpenAI\" above, paste your key, and click \"Save API Key\".", "Selecciona \"OpenAI\" arriba, pega tu clave y pulsa \"Guardar clave API\".")}</li>
            </ol>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--muted)" }}>
            {l(
              "Security note: Your key is encrypted on the server using AES-256-GCM and never sent back to your browser. You can remove it at any time from this page.",
              "Nota de seguridad: Tu clave se cifra en el servidor con AES-256-GCM y nunca se devuelve al navegador. Puedes quitarla cuando quieras desde esta página.",
            )}
          </p>
        </div>
      </details>
    </section>
  );
}
