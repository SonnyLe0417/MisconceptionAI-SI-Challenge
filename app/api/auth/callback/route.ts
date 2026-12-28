import {
  authClient,
  learningConfigured,
  requestOrigin,
  safeNextPath,
} from "../../../../lib/learning-server";

function redirectNoStore(target: string) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: target,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"), "/classroom");
  const origin = requestOrigin(request);

  if (!code || !learningConfigured()) {
    return redirectNoStore(`${origin}/classroom?authError=google`);
  }

  try {
    const supabase = await authClient(request);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectNoStore(`${origin}/classroom?authError=google`);
    }
    return redirectNoStore(`${origin}${next}`);
  } catch {
    return redirectNoStore(`${origin}/classroom?authError=google`);
  }
}
