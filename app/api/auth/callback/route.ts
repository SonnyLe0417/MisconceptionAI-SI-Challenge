import { NextResponse } from "next/server";
import {
  createRouteAuthClient,
  learningConfigured,
  requestOrigin,
  safeNextPath,
} from "../../../../lib/learning-server";

function redirectNoStore(target: string) {
  const response = NextResponse.redirect(target, { status: 302 });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"), "/classroom");
  const origin = requestOrigin(request);

  if (url.searchParams.get("error")) {
    return redirectNoStore(`${origin}/classroom?authError=provider`);
  }

  const code = url.searchParams.get("code");
  if (!code || !learningConfigured()) {
    return redirectNoStore(`${origin}/classroom?authError=missing_code`);
  }

  try {
    const { supabase, applyCookies } = await createRouteAuthClient(request);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth-callback]", error.message);
      return redirectNoStore(`${origin}/classroom?authError=exchange`);
    }
    return applyCookies(redirectNoStore(`${origin}${next}`));
  } catch (err) {
    console.error("[auth-callback]", err instanceof Error ? err.message : String(err));
    return redirectNoStore(`${origin}/classroom?authError=exchange`);
  }
}
