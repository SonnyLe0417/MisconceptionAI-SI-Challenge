import { z } from "zod";
import {
  ApiError,
  classCode,
  readJson,
  requireMember,
  reservePublicTutor,
  sameOrigin,
} from "../../../lib/access";
import { detectObviousMismatch, extractMissingTokens } from "../../../lib/correlation";
import { reserveAi } from "../../../lib/db";
import { MathInputError } from "../../../lib/expression";
import { learningConfigured } from "../../../lib/learning-server";
import { aiApiKey, DemoProvider, provider } from "../../../lib/provider";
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
  studentWork: z.array(z.string().trim().min(1).max(1200)).min(1).max(20),
  language: z.enum(["en", "es"]).default("en"),
  image: z
    .string()
    .max(3600000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
    .optional(),
  classCode: classCode.default("DEMO"),
  judge: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const payload = await readJson(req, 3_601_024);
    const parsed = schema.safeParse(payload);
    if (!parsed.success) throw new ApiError(400, "Check your submission.");
    const { confirmedProblem, studentWork, language, image, classCode: code, judge } = parsed.data;

    if (judge) {
      throw new ApiError(403, "Guided problem checking is disabled in the tour.");
    }

    const es = language === "es";
    const mismatch = detectObviousMismatch(confirmedProblem, studentWork);

    const userKey = await getActiveUserApiKey(req);
    return await runWithUserApiKey(userKey, async () => {
      // Offline fallback when no AI key is configured
      if (!aiApiKey()) {
      if (mismatch) {
        return json({
          topic: es ? "Revisión de correlación" : "Correlation check",
          summary: es
            ? "Tus pasos parecen válidos por separado, pero no corresponden al problema confirmado."
            : "Your steps may be valid on their own, but they don’t appear to solve the confirmed problem.",
          status: "needs-work",
          firstIssueLine: 0,
          correlation: {
            status: "unrelated",
            reason: es
              ? "Tus cálculos son independientes y no usan los números, variables o relaciones del problema confirmado."
              : mismatch.reason,
            suggestedStartHint: es
              ? "Vuelve a leer el problema confirmado arriba y escribe primero los datos o la relación dada."
              : mismatch.suggestedStartHint,
            missingTokens: extractMissingTokens(confirmedProblem, studentWork),
          },
          findings: [
            {
              line: 0,
              label: es ? "No coincide con el problema" : "Unrelated to problem",
              status: "check",
              explanation: es
                ? "Escribe el primer paso usando los valores y variables del problema confirmado."
                : "Write your first step using the values and variables from the confirmed problem.",
            },
          ],
          guidingQuestion: es
            ? "¿Qué datos o relación te da el problema confirmado para empezar?"
            : "What given values or relationship in the confirmed problem can you start with?",
          hints: [
            es
              ? "Subraya las cantidades y la pregunta exacta del problema."
              : "Identify the given quantities and what the question asks you to find.",
            es
              ? "Escribe una ecuación o regla usando los números del problema."
              : "Write down an equation or rule using the numbers from the problem.",
            es
              ? "Vuelve a comprobar tus pasos en cuanto conectes tu primer paso con el problema."
              : "Re-check once your first line connects directly to the problem.",
          ],
          nextStepPrompt: es
            ? "Escribe tu primer paso para el problema confirmado…"
            : "Write your first step for the confirmed problem…",
        });
      }

      const demo = new DemoProvider();
      try {
        const result = await demo.inspect(studentWork);
        return json({
          topic: es ? "Revisión paso a paso (local)" : "Step check (local)",
          summary:
            result.index < 0
              ? es
                ? "Los pasos escritos son matemáticamente válidos."
                : "Your written steps are mathematically valid."
              : es
                ? `Revisa el paso ${result.index + 1}: ${result.question}`
                : `Take a closer look at step ${result.index + 1}: ${result.question}`,
          status: result.index < 0 ? "correct" : "mistake",
          firstIssueLine: result.index,
          correlation: {
            status: "aligned",
            reason: es
              ? "No se detectó una discrepancia obvia con el problema confirmado (modo local)."
              : "No obvious mismatch detected against the confirmed problem (local check).",
          },
          findings:
            result.index < 0
              ? []
              : [
                  {
                    line: result.index,
                    label: es ? "Revisa este paso" : "Check this step",
                    status: "mistake",
                    explanation: result.question,
                  },
                ],
          guidingQuestion: result.question,
          hints: result.hints,
          nextStepPrompt: es
            ? "Escribe tu paso corregido o haz una pregunta…"
            : "Write your revised step or ask a question…",
        });
      } catch (err) {
        return json({
          topic: es ? "Revisión pendiente" : "Needs AI tutor",
          summary:
            err instanceof MathInputError
              ? err.message
              : es
                ? "Agrega una clave de IA para revisar este tipo de problema."
                : "Configure an AI provider key to check multi-topic steps like this.",
          status: "unclear",
          firstIssueLine: -1,
          correlation: {
            status: "partially_aligned",
            reason: es
              ? "El verificador local solo cubre aritmética y ecuaciones lineales de una variable."
              : "The offline checker only handles arithmetic and single-variable linear equations.",
          },
          findings: [],
          guidingQuestion: es
            ? "¿Qué relación matemática describe el problema confirmado?"
            : "What mathematical relationship describes the confirmed problem?",
          hints: [
            es ? "Identifica los datos conocidos." : "List the given information.",
            es ? "Define lo que buscas." : "Define the unknown you need to find.",
            es ? "Escribe la primera ecuación." : "Write the first equation.",
          ],
          nextStepPrompt: es ? "Escribe tu siguiente paso…" : "Write your next step…",
        });
      }
    }

    const publicMode = code === "DEMO";
    if (!publicMode && learningConfigured()) {
      throw new ApiError(403, "Open this classroom from your account.");
    }
    const member = publicMode ? null : requireMember(req, code, false);
    if (member) await reserveAi(member, 1);
    else if (!userKey) reservePublicTutor(req);

    return json(await provider.checkSteps(confirmedProblem, studentWork, language, image));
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
      return json({ error: "Checking timed out. Please retry." }, { status: 504 });
    }
    return json({ error: "Could not check your steps. Please retry." }, { status: 503 });
  }
}
