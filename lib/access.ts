import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { previewMath } from "./expression";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export const classCode = z.string().regex(/^[A-Z0-9-]{1,20}$/);
const entries = z
  .array(
    z.strictObject({
      room: classCode.refine((room) => room !== "DEMO"),
      member: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
      role: z.enum(["student", "teacher"]),
      digest: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  )
  .max(5000);
export type Member = z.infer<typeof entries>[number];
const cookie = "misconception_member";
const lifetime = 8 * 60 * 60;
let rosterSource: string | undefined;
let roster: Member[] = [];
function members() {
  const source = process.env.CLASSROOM_MEMBERS_JSON;
  if (source === rosterSource) return roster;
  const list = entries.parse(JSON.parse(source || "[]"));
  if (
    new Set(list.map((m) => m.digest)).size !== list.length ||
    new Set(list.map((m) => m.room + "/" + m.member)).size !== list.length
  )
    throw new Error("Duplicate membership configuration");
  roster = list;
  rosterSource = source;
  return roster;
}
function secret() {
  const value = process.env.CLASSROOM_SESSION_SECRET;
  if (!value || !/^[A-Za-z0-9_-]{43,}$/.test(value))
    throw new ApiError(503, "Classroom service is unavailable.");
  return value;
}
function equalText(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
function sign(label: string, payload: string) {
  return createHmac("sha256", secret())
    .update(label)
    .update("\0")
    .update(payload)
    .digest("base64url");
}
const sessionData = z.tuple([classCode, z.string(), z.string(), z.int()]);
const JOIN_WINDOW_MS = 15 * 60 * 1000;
const JOIN_ROOM_LIMIT = 15;
const JOIN_GLOBAL_LIMIT = 100;
const JOIN_MAX_KEYS = 1000;
const joinFailures = new Map<string, { count: number; resetAt: number }>();

export function resetJoinLimits() {
  joinFailures.clear();
}

function activeFailureCount(key: string, now: number) {
  const entry = joinFailures.get(key);
  if (!entry || entry.resetAt <= now) {
    if (entry) joinFailures.delete(key);
    return 0;
  }
  return entry.count;
}

function recordJoinFailure(key: string, now: number) {
  if (!joinFailures.has(key) && joinFailures.size >= JOIN_MAX_KEYS) {
    for (const [k, v] of joinFailures) {
      if (v.resetAt <= now) joinFailures.delete(k);
    }
    if (joinFailures.size >= JOIN_MAX_KEYS) {
      const oldest = joinFailures.keys().next().value;
      if (oldest !== undefined && oldest !== "*") joinFailures.delete(oldest);
    }
  }
  const current = joinFailures.get(key);
  if (!current || current.resetAt <= now) {
    joinFailures.set(key, { count: 1, resetAt: now + JOIN_WINDOW_MS });
  } else {
    current.count += 1;
  }
}

const SCAN_WINDOW_MS = 24 * 60 * 60 * 1000;
export const PUBLIC_SCAN_DAILY_LIMIT = 3;
const SCAN_CLIENT_LIMIT = PUBLIC_SCAN_DAILY_LIMIT;
const SCAN_GLOBAL_LIMIT = 120;
const SCAN_MAX_KEYS = 1000;
const publicScans = new Map<string, { count: number; resetAt: number }>();

export function resetPublicScanLimits() {
  publicScans.clear();
}

export function getPublicScanStatus(req: Request) {
  const now = Date.now();
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const clientKey = (forwarded || realIp || "local").slice(0, 64);
  const used = activeScanCount(clientKey, now);
  const entry = publicScans.get(clientKey);
  const resetsAt = entry && entry.resetAt > now ? entry.resetAt : now + SCAN_WINDOW_MS;
  return {
    limit: PUBLIC_SCAN_DAILY_LIMIT,
    used,
    remaining: Math.max(0, PUBLIC_SCAN_DAILY_LIMIT - used),
    resetsAt: new Date(resetsAt).toISOString(),
  };
}

function activeScanCount(key: string, now: number) {
  const entry = publicScans.get(key);
  if (!entry || entry.resetAt <= now) {
    if (entry) publicScans.delete(key);
    return 0;
  }
  return entry.count;
}

function recordPublicScan(key: string, now: number) {
  if (!publicScans.has(key) && publicScans.size >= SCAN_MAX_KEYS) {
    for (const [k, v] of publicScans) {
      if (v.resetAt <= now) publicScans.delete(k);
    }
    if (publicScans.size >= SCAN_MAX_KEYS) {
      for (const k of publicScans.keys()) {
        if (k !== "*") {
          publicScans.delete(k);
          break;
        }
      }
    }
  }
  const current = publicScans.get(key);
  if (!current || current.resetAt <= now) {
    publicScans.set(key, { count: 1, resetAt: now + SCAN_WINDOW_MS });
  } else {
    current.count += 1;
  }
}

export function reservePublicScan(req: Request) {
  const now = Date.now();
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const clientKey = (forwarded || realIp || "local").slice(0, 64);
  const clientUsed = activeScanCount(clientKey, now);
  if (clientUsed >= SCAN_CLIENT_LIMIT) {
    const entry = publicScans.get(clientKey);
    const retryAfter = entry && entry.resetAt > now ? Math.max(60, Math.ceil((entry.resetAt - now) / 1000)) : 86400;
    throw new ApiError(
      429,
      `You have used all ${PUBLIC_SCAN_DAILY_LIMIT} free scans for today on the public key. Add your own free API key in Settings for unlimited scans, or try again tomorrow.`,
      retryAfter,
    );
  }
  if (activeScanCount("*", now) >= SCAN_GLOBAL_LIMIT) {
    throw new ApiError(
      429,
      "Too many image scans right now. Add your own API key in Settings or try again shortly.",
      60,
    );
  }
  recordPublicScan(clientKey, now);
  recordPublicScan("*", now);
}

const TUTOR_WINDOW_MS = 15 * 60 * 1000;
const TUTOR_CLIENT_LIMIT = 30;
const TUTOR_GLOBAL_LIMIT = 240;
const publicTutors = new Map<string, { count: number; resetAt: number }>();

export function resetPublicTutorLimits() {
  publicTutors.clear();
}

function activeCountIn(
  map: Map<string, { count: number; resetAt: number }>,
  key: string,
  now: number,
) {
  const entry = map.get(key);
  if (!entry || entry.resetAt <= now) {
    if (entry) map.delete(key);
    return 0;
  }
  return entry.count;
}

function recordCountIn(
  map: Map<string, { count: number; resetAt: number }>,
  key: string,
  now: number,
  windowMs: number,
) {
  if (!map.has(key) && map.size >= SCAN_MAX_KEYS) {
    for (const [k, v] of map) {
      if (v.resetAt <= now) map.delete(k);
    }
    if (map.size >= SCAN_MAX_KEYS) {
      for (const k of map.keys()) {
        if (k !== "*") {
          map.delete(k);
          break;
        }
      }
    }
  }
  const current = map.get(key);
  if (!current || current.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    current.count += 1;
  }
}

export function reservePublicTutor(req: Request) {
  const now = Date.now();
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const clientKey = (forwarded || realIp || "local").slice(0, 64);
  if (
    activeCountIn(publicTutors, clientKey, now) >= TUTOR_CLIENT_LIMIT ||
    activeCountIn(publicTutors, "*", now) >= TUTOR_GLOBAL_LIMIT
  ) {
    throw new ApiError(
      429,
      "Too many AI tutor requests right now. Try again in a few minutes.",
      60,
    );
  }
  recordCountIn(publicTutors, clientKey, now, TUTOR_WINDOW_MS);
  recordCountIn(publicTutors, "*", now, TUTOR_WINDOW_MS);
}

export function joinClassroom(room: string, credential: string) {
  const now = Date.now();
  if (
    activeFailureCount(room, now) >= JOIN_ROOM_LIMIT ||
    activeFailureCount("*", now) >= JOIN_GLOBAL_LIMIT
  ) {
    throw new ApiError(429, "Too many attempts. Try again later.", 60);
  }
  const digest = createHash("sha256").update(credential).digest("hex");
  const member = members().find(
    (m) => m.room === room && equalText(m.digest, digest),
  );
  if (!member) {
    recordJoinFailure(room, now);
    recordJoinFailure("*", now);
    throw new ApiError(403, "This classroom credential is invalid.");
  }
  joinFailures.delete(room);
  const data = Buffer.from(
    JSON.stringify([
      room,
      member.member,
      digest,
      Math.floor(Date.now() / 1000) + lifetime,
    ]),
  ).toString("base64url");
  return data + "." + sign("session", data);
}
export function sessionCookie(req: Request, value?: string) {
  const url = new URL(req.url);
  const authority = req.headers.get("host") ?? url.host;
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(authority);
  const secure =
    url.protocol === "https:" ||
    forwardedProto === "https" ||
    process.env.APP_ORIGIN?.startsWith("https://") ||
    process.env.VERCEL ||
    !loopback;
  return (
    cookie +
    "=" +
    (value ?? "") +
    "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
    (value ? lifetime : 0) +
    (secure ? "; Secure" : "")
  );
}
export function memberFor(req: Request): Member | null {
  const token = req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((value) => value.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  if (!token || token.length > 1000) return null;
  const [data, signature, extra] = token.split(".");
  if (
    !data ||
    !signature ||
    extra ||
    !equalText(signature, sign("session", data))
  )
    return null;
  try {
    const [room, id, digest, expires] = sessionData.parse(
      JSON.parse(Buffer.from(data, "base64url").toString()),
    );
    if (expires <= Math.floor(Date.now() / 1000)) return null;
    return (
      members().find(
        (m) =>
          m.room === room && m.member === id && equalText(m.digest, digest),
      ) ?? null
    );
  } catch {
    return null;
  }
}
export function requireMember(req: Request, room: string, teacher = false) {
  const member = memberFor(req);
  if (!member)
    throw new ApiError(
      401,
      "Join this classroom with your membership credential.",
    );
  if (member.room !== room || (teacher && member.role !== "teacher"))
    throw new ApiError(
      403,
      "You do not have permission for this classroom action.",
    );
  return member;
}
export function publicMember(member: Member | null) {
  return member
    ? {
        room: member.room,
        scope: sign("progress", member.room + "/" + member.member),
        role: member.role,
      }
    : null;
}
export function workProof(member: Member, work: string[]) {
  return sign(
    "diagnosis",
    JSON.stringify([
      member.room,
      member.member,
      work.map((line) => previewMath(line) ?? line),
    ]),
  );
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const site = req.headers.get("sec-fetch-site");
  const url = new URL(req.url);
  let expected: string;
  try {
    if (process.env.APP_ORIGIN) {
      expected = new URL(process.env.APP_ORIGIN).origin;
    } else {
      const rawProto = req.headers
        .get("x-forwarded-proto")
        ?.split(",")[0]
        ?.trim()
        .toLowerCase();
      const proto =
        rawProto === "http" || rawProto === "https"
          ? rawProto
          : url.protocol.replace(/:$/, "");
      const host =
        req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
        req.headers.get("host") ||
        url.host;
      expected = new URL(`${proto}://${host}`).origin;
    }
  } catch {
    throw new ApiError(403, "This request must originate from the application.");
  }
  if (site && site !== "same-origin" && site !== "none") {
    throw new ApiError(403, "This request must originate from the application.");
  }
  if (origin) {
    if (origin !== expected) {
      throw new ApiError(403, "This request must originate from the application.");
    }
    return;
  }
  if (referer) {
    try {
      if (new URL(referer).origin !== expected) {
        throw new ApiError(403, "This request must originate from the application.");
      }
    } catch {
      throw new ApiError(403, "This request must originate from the application.");
    }
  }
}

export async function readJson(req: Request, limit: number) {
  if (
    !req.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    throw new ApiError(415, "Send a JSON request.");
  if (Number(req.headers.get("content-length")) > limit)
    throw new ApiError(413, "This submission exceeds the upload limit.");
  if (!req.body) throw new ApiError(400, "Check your submission.");
  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => {});
        throw new ApiError(413, "This submission exceeds the upload limit.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "Check your submission.");
  } finally {
    reader.releaseLock();
  }
}
