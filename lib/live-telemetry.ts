export type LiveTelemetryEvent = {
  id: string;
  classCode: string;
  skill: number;
  misconceptionId?: string;
  resolved: boolean;
  timestamp: number;
};

const STORAGE_KEY = "misconception-live-telemetry-v1";
const CHANNEL_NAME = "misconception-telemetry";
const MAX_EVENTS = 100;

function safeRead(): LiveTelemetryEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getLiveTelemetry(classCode?: string): LiveTelemetryEvent[] {
  const all = safeRead();
  if (!classCode) return all;
  return all.filter((e) => e.classCode === classCode);
}

export function emitLiveTelemetry(
  event: Omit<LiveTelemetryEvent, "id" | "timestamp">,
): LiveTelemetryEvent | null {
  if (typeof window === "undefined") return null;
  const full: LiveTelemetryEvent = {
    ...event,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
  };
  try {
    const existing = safeRead();
    const next = [...existing, full].slice(-MAX_EVENTS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(full);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
  return full;
}

export function clearLiveTelemetry() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "reset" });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribeLiveTelemetry(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  let ch: BroadcastChannel | null = null;
  try {
    if ("BroadcastChannel" in window) {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = () => onChange();
    }
  } catch {
    ch = null;
  }
  return () => {
    window.removeEventListener("storage", onStorage);
    ch?.close();
  };
}
