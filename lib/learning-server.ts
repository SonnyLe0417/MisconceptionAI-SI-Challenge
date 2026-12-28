import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { ApiError } from "./access";

function configuration() {
  const url = process.env.SUPABASE_URL;
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  return url && publishable && secret ? { url, publishable, secret } : null;
}

export function learningConfigured() {
  return configuration() !== null;
}

export function requestOrigin(request: Request): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) return new URL(configured).origin;
  const url = new URL(request.url);
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : url.protocol.replace(":", "");
  const host = request.headers.get("host")?.trim() || url.host;
  return new URL(`${proto}://${host}`).origin;
}

export function safeNextPath(
  raw: string | null | undefined,
  fallback = "/classroom",
): string {
  const value = raw?.trim();
  if (
    !value ||
    value.length > 120 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\x00-\x1f\x7f]/.test(value)
  ) {
    return fallback;
  }
  return value;
}

export async function authClient(request: Request) {
  const config = configuration();
  if (!config) throw new ApiError(503, "Classroom accounts are unavailable.");
  const jar = await cookies();
  const url = new URL(request.url);
  const authority = request.headers.get("host") ?? url.host;
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(authority);
  const secure = !loopback || url.protocol === "https:" || forwardedProto === "https" ||
    process.env.APP_ORIGIN?.startsWith("https:") === true || process.env.VERCEL === "1";
  return createServerClient(config.url, config.publishable, {
    cookieOptions: { name: "misconception_auth", httpOnly: true, sameSite: "lax", secure },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => values.forEach(({ name, value, options }) => jar.set(name, value, options)),
    },
  });
}

export async function createRouteAuthClient(request: Request) {
  const config = configuration();
  if (!config) throw new ApiError(503, "Classroom accounts are unavailable.");
  const jar = await cookies();
  const url = new URL(request.url);
  const authority = request.headers.get("host") ?? url.host;
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(authority);
  const secure =
    !loopback ||
    url.protocol === "https:" ||
    forwardedProto === "https" ||
    process.env.APP_ORIGIN?.startsWith("https:") === true ||
    process.env.VERCEL === "1";
  const pending: {
    name: string;
    value: string;
    options?: Parameters<NextResponse["cookies"]["set"]>[2];
  }[] = [];
  const supabase = createServerClient(config.url, config.publishable, {
    cookieOptions: { name: "misconception_auth", httpOnly: true, sameSite: "lax", secure },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values) {
          pending.push({
            name,
            value,
            options: options as Parameters<NextResponse["cookies"]["set"]>[2],
          });
          try {
            jar.set(name, value, options);
          } catch {
            // Route handler responses apply pending cookies directly via applyCookies().
          }
        }
      },
    },
  });
  return {
    supabase,
    applyCookies(response: NextResponse): NextResponse {
      for (const { name, value, options } of pending) {
        response.cookies.set(name, value, options);
      }
      return response;
    },
  };
}

export function learningAdmin() {
  const config = configuration();
  if (!config) throw new ApiError(503, "Classroom accounts are unavailable.");
  return createClient(config.url, config.secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", cache: "no-store", signal: init?.signal ?? AbortSignal.timeout(10000) }) },
  });
}

const errors: Record<string, [number, string]> = {
  "sign-in": [401, "Sign in to continue."],
  onboard: [403, "Choose your account role first."],
  deleting: [403, "This account is pending deletion."],
  forbidden: [403, "You do not have access to this classroom or worksheet."],
  "invalid-code": [404, "This classroom code is unavailable."],
  missing: [404, "The attachment is unavailable."],
  rate: [429, "Too many attempts. Try again in 15 minutes."],
  "read-only": [409, "This worksheet is not accepting changes."],
  conflict: [409, "This work changed elsewhere. Reload it before making another change."],
  "username-taken": [409, "That username is already in use."],
  "profile-invalid": [400, "Check your profile fields and character limits."],
};

export async function learningCommand(actor: string, action: string, args: object = {}) {
  return runCommand("learning_command", actor, action, args);
}

export async function profileCommand(actor: string, action: string, args: object = {}) {
  return runCommand("learning_profile", actor, action, args);
}

export async function worksheetCommand(actor: string, action: string, args: object) {
  return runCommand("learning_worksheet_tutoring", actor, action, args);
}

async function runCommand(procedure: string, actor: string, action: string, args: object) {
  const { data, error } = await learningAdmin().rpc(procedure, { actor, action, args });
  if (error || !data || typeof data !== "object")
    throw new ApiError(503, "The classroom could not be updated. Try again.");
  if (typeof data.error === "string") {
    const [status, message] = errors[data.error] ?? [503, "The classroom is unavailable."];
    throw new ApiError(status, message);
  }
  return data;
}
