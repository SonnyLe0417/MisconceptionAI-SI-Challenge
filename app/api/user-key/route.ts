import { z } from "zod";
import {
  ApiError,
  getPublicScanStatus,
  readJson,
  sameOrigin,
} from "../../../lib/access";
import {
  clearUserKeyCookieHeader,
  deleteUserApiKey,
  getStoredApiKeyMeta,
  resolveOwnerKey,
  saveUserApiKey,
  userKeyCookieHeader,
} from "../../../lib/user-api-key";

const json = (data: unknown, options?: ResponseInit) =>
  Response.json(data, {
    ...options,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...options?.headers,
    },
  });

const saveSchema = z.strictObject({
  provider: z.enum(["gemini", "openai"]),
  apiKey: z
    .string()
    .trim()
    .min(16, "API key looks too short.")
    .max(240, "API key looks too long.")
    .regex(/^\S+$/, "API key must not contain spaces."),
});

export async function GET(req: Request) {
  const meta = await getStoredApiKeyMeta(req);
  const publicScans = getPublicScanStatus(req);
  return json({
    ...meta,
    publicScans,
  });
}

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const payload = await readJson(req, 4_096);
    const parsed = saveSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message || "Check your API key.");
    }
    const { ownerKey, scope, newGuestId } = await resolveOwnerKey(req, { createGuestId: true });
    if (!ownerKey) {
      throw new ApiError(500, "Could not initialize storage for your API key.");
    }
    const saved = await saveUserApiKey(ownerKey, parsed.data.provider, parsed.data.apiKey);
    const publicScans = getPublicScanStatus(req);
    const headers: HeadersInit = newGuestId
      ? { "Set-Cookie": userKeyCookieHeader(newGuestId, req) }
      : {};
    return json({ ...saved, scope, publicScans }, { headers });
  } catch (e) {
    if (e instanceof ApiError) {
      return json({ error: e.message }, { status: e.status });
    }
    return json({ error: "Could not save your API key. Please try again." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    sameOrigin(req);
    const { ownerKey, scope } = await resolveOwnerKey(req);
    if (ownerKey) {
      await deleteUserApiKey(ownerKey);
    }
    const publicScans = getPublicScanStatus(req);
    return json(
      { configured: false, scope, provider: null, last4: null, publicScans },
      { headers: { "Set-Cookie": clearUserKeyCookieHeader(req) } },
    );
  } catch (e) {
    if (e instanceof ApiError) {
      return json({ error: e.message }, { status: e.status });
    }
    return json({ error: "Could not remove your API key. Please try again." }, { status: 500 });
  }
}
