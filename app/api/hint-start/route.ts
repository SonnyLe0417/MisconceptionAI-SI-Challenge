import { z } from "zod";
import {
  ApiError,
  classCode,
  readJson,
  requireMember,
  reservePublicTutor,
  sameOrigin,
} from "../../../lib/access";
import { reserveAi } from "../../../lib/db";
import { learningConfigured } from "../../../lib/learning-server";
import { aiApiKey, provider } from "../../../lib/provider";
import { getActiveUserApiKey } from "../../../lib/user-api-key";
import { runWithUserApiKey } from "../../../lib/user-key-context";

const json = (data: unknown, options?: ResponseInit) =>
  Response.json(data, {
    ...options,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...options?.headers,
    },
  });

const schema = z.strictObject({
  confirmedProblem: z.string().trim().min(1).max(3000),
  language: z.enum(["en", "es"]).default("en"),
  classCode: classCode.default("DEMO"),
  judge: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const payload = await readJson(req, 16_384);
    const parsed = schema.safeParse(payload);
    if (!parsed.success) throw new ApiError(400, "Check your request.");
    const { confirmedProblem, language, classCode: code, judge } = parsed.data;
    const es = language === "es";

    const userKey = await getActiveUserApiKey(req);
    return await runWithUserApiKey(userKey, async () => {
      if (judge || !aiApiKey()) {
        return json({
          prompt: es
            ? "Vamos a dividir el problema en partes pequeñas antes de escribir ecuaciones."
            : "Let’s break the problem into smaller pieces before writing any equations.",
          givensQuestion: es
            ? "¿Qué números, valores o relaciones conocidas te da el enunciado?"
            : "Which given numbers, quantities, or relationships appear in the problem statement?",
          goalQuestion: es
            ? "¿Qué cantidad o regla exacta te pide encontrar la pregunta?"
            : "What exact quantity, value, or rule is the question asking you to find?",
          firstMoveTip: es
            ? "Escribe en una línea los datos conocidos y una palabra o letra para lo que buscas."
            : "Start by listing the given information on one line and naming what you are trying to find.",
        });
      }

      const publicMode = code === "DEMO";
      if (!publicMode && learningConfigured()) {
        throw new ApiError(403, "Open this classroom from your account.");
      }
      const member = publicMode ? null : requireMember(req, code, false);
      if (member) await reserveAi(member, 1);
      else if (!userKey) reservePublicTutor(req);

      return json(await provider.hintStart(confirmedProblem, language));
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return json(
        { error: e.message },
        {
          status: e.status,
          headers: e.retryAfter ? { "Retry-After": String(e.retryAfter) } : undefined,
        },
      );
    }
    if (e instanceof Error && ["TimeoutError", "AbortError"].includes(e.name)) {
      return json({ error: "Hint request timed out. Please retry." }, { status: 504 });
    }
    return json({ error: "Could not load a starting hint. Please retry." }, { status: 503 });
  }
}
