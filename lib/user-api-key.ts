import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { learningConfigured, authClient } from "./learning-server";
import { type ActiveUserApiKey, type UserApiKeyProvider } from "./user-key-context";

export const USER_KEY_COOKIE = "misconception_key_id";

type CachedEntry = {
  provider: UserApiKeyProvider;
  encrypted: string;
  last4: string;
  updatedAt: Date;
};

const globalStore = globalThis as typeof globalThis & {
  __userApiKeyPrisma?: PrismaClient;
  __userApiKeyCache?: Map<string, CachedEntry>;
};

const memoryCache = () => (globalStore.__userApiKeyCache ??= new Map<string, CachedEntry>());

function prismaClient(): PrismaClient | null {
  if (!process.env.DATABASE_URL?.startsWith("file:")) return null;
  try {
    return (globalStore.__userApiKeyPrisma ??= new PrismaClient());
  } catch {
    return null;
  }
}

function encryptionKey(): Buffer {
  const secret =
    process.env.USER_API_KEY_SECRET?.trim() ||
    process.env.CLASSROOM_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    "misconception-ai-local-server-key";
  return createHash("sha256").update("user-api-key-v1\0").update(secret).digest();
}

export function encryptApiKey(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptApiKey(packed: string): string | null {
  try {
    const parts = packed.split(".");
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const ciphertext = Buffer.from(parts[2], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name && rest.length) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

export async function resolveOwnerKey(
  req: Request,
  options?: { createGuestId?: boolean },
): Promise<{
  ownerKey: string | null;
  scope: "account" | "guest";
  newGuestId?: string;
}> {
  if (learningConfigured()) {
    try {
      const client = await authClient(req);
      const { data } = await client.auth.getUser();
      if (data.user?.id) {
        return { ownerKey: `user:${data.user.id}`, scope: "account" };
      }
    } catch {
      // Fall through to guest cookie key
    }
  }
  const existing = readCookie(req, USER_KEY_COOKIE);
  if (existing && /^[A-Za-z0-9_-]{32,64}$/.test(existing)) {
    return { ownerKey: `guest:${existing}`, scope: "guest" };
  }
  if (options?.createGuestId) {
    const guestId = randomBytes(32).toString("base64url");
    return { ownerKey: `guest:${guestId}`, scope: "guest", newGuestId: guestId };
  }
  return { ownerKey: null, scope: "guest" };
}

export async function getStoredApiKeyMeta(req: Request) {
  const { ownerKey, scope } = await resolveOwnerKey(req);
  if (!ownerKey) {
    return { configured: false as const, scope, provider: null, last4: null };
  }
  const entry = await loadEntry(ownerKey);
  if (!entry) {
    return { configured: false as const, scope, provider: null, last4: null };
  }
  return {
    configured: true as const,
    scope,
    provider: entry.provider,
    last4: entry.last4,
  };
}

async function loadEntry(ownerKey: string): Promise<CachedEntry | null> {
  const cached = memoryCache().get(ownerKey);
  if (cached) return cached;
  const db = prismaClient();
  if (!db) return null;
  try {
    const row = await db.userApiKey.findUnique({ where: { ownerKey } });
    if (!row) return null;
    if (row.provider !== "gemini" && row.provider !== "openai") return null;
    const entry: CachedEntry = {
      provider: row.provider,
      encrypted: row.encrypted,
      last4: row.last4,
      updatedAt: row.updatedAt,
    };
    memoryCache().set(ownerKey, entry);
    return entry;
  } catch {
    return null;
  }
}

export async function getActiveUserApiKey(req: Request): Promise<ActiveUserApiKey | undefined> {
  const { ownerKey } = await resolveOwnerKey(req);
  if (!ownerKey) return undefined;
  const entry = await loadEntry(ownerKey);
  if (!entry) return undefined;
  const decrypted = decryptApiKey(entry.encrypted);
  if (!decrypted) return undefined;
  return { provider: entry.provider, key: decrypted };
}

export async function saveUserApiKey(
  ownerKey: string,
  provider: UserApiKeyProvider,
  rawKey: string,
) {
  const cleaned = rawKey.trim();
  const encrypted = encryptApiKey(cleaned);
  const last4 = cleaned.slice(-4);
  const entry: CachedEntry = { provider, encrypted, last4, updatedAt: new Date() };
  memoryCache().set(ownerKey, entry);

  const db = prismaClient();
  if (db) {
    try {
      await db.userApiKey.upsert({
        where: { ownerKey },
        create: { ownerKey, provider, encrypted, last4 },
        update: { provider, encrypted, last4 },
      });
    } catch {
      // Keep in-memory fallback if DB is read-only (e.g., serverless cold mount)
    }
  }
  return { configured: true as const, provider, last4 };
}

export async function deleteUserApiKey(ownerKey: string) {
  memoryCache().delete(ownerKey);
  const db = prismaClient();
  if (db) {
    try {
      await db.userApiKey.deleteMany({ where: { ownerKey } });
    } catch {
      // Ignore if already absent or read-only
    }
  }
}

function isSecureCookie(req: Request): boolean {
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() ||
    new URL(req.url).protocol.replace(":", "");
  return proto === "https";
}

export function userKeyCookieHeader(guestId: string, req: Request): string {
  const secure = isSecureCookie(req) ? "; Secure" : "";
  return `${USER_KEY_COOKIE}=${encodeURIComponent(guestId)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${60 * 60 * 24 * 30}${secure}`;
}

export function clearUserKeyCookieHeader(req: Request): string {
  const secure = isSecureCookie(req) ? "; Secure" : "";
  return `${USER_KEY_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}
