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
          topic: es ? "Ejemplo guiado" : "Guided walkthrough",
          problemRestated: confirmedProblem.slice(0, 600),
          steps: [
            {
              title: es ? "Identifica los datos" : "Identify the given values",
              work: es ? "Datos del enunciado" : "List givens and unknowns",
              explanation: es
                ? "Anota cada número, variable o condición que aparece en el problema."
                : "Write down every number, variable, or condition given in the problem statement.",
            },
            {
              title: es ? "Plantea la relación" : "Set up the relationship",
              work: es ? "Configura la ecuación o regla" : "Write the equation or rule",
              explanation: es
                ? "Conecta los datos con la fórmula o propiedad que responde a la pregunta."
                : "Connect the givens using the formula or property that matches what the question asks.",
            },
            {
              title: es ? "Resuelve y comprueba" : "Solve and verify",
              work: es ? "Despeja y verifica unidades/signos" : "Isolate the target & check signs",
              explanation: es
                ? "Realiza cada operación en ambos lados y comprueba el resultado en el problema original."
                : "Apply each operation to both sides and verify your result back in the original problem.",
            },
          ],
          finalAnswer: es
            ? "Configura una clave de IA para ver el resultado exacto resuelto."
            : "Configure an AI API key to compute the exact final answer.",
          keyTakeaway: es
            ? "Revisa cada signo y unidad antes de escribir tu respuesta final."
            : "Double-check every sign and unit before finalizing your answer.",
        });
      }

      const publicMode = code === "DEMO";
      if (!publicMode && learningConfigured()) {
        throw new ApiError(403, "Open this classroom from your account.");
      }
      const member = publicMode ? null : requireMember(req, code, false);
      if (member) await reserveAi(member, 1);
      else if (!userKey) reservePublicTutor(req);

      return json(await provider.solveFirst(confirmedProblem, language));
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
      return json({ error: "Worked solution timed out. Please retry." }, { status: 504 });
    }
    return json({ error: "Could not solve this problem right now. Please retry." }, { status: 503 });
  }
}
