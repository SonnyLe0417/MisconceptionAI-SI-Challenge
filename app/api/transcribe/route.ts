import { z } from "zod";
import {
  ApiError,
  classCode,
  readJson,
  requireMember,
  reservePublicScan,
  sameOrigin,
} from "../../../lib/access";
import { splitNumberedQuestions } from "../../../lib/correlation";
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
  image: z
    .string()
    .max(3600000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
  classCode: classCode.default("DEMO"),
  judge: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const payload = await readJson(req, 3_601_024);
    const parsed = schema.safeParse(payload);
    if (!parsed.success) throw new ApiError(400, "Check your image upload.");
    const { image, classCode: code, judge } = parsed.data;

    if (judge) {
      return json({
        lines: [{ latex: "4(x + 3) = 28" }],
        topic: "Distribution (Tour)",
        kind: "problem",
        imageType: "problem_only",
        questions: [],
        detectedProblems: [],
        demoFallback: true,
      });
    }

    const userKey = await getActiveUserApiKey(req);
    return await runWithUserApiKey(userKey, async () => {
      if (!aiApiKey()) {
        return json({
          lines: [
            {
              latex: "4(x + 3) = 28",
              confidence: 0.95,
            },
          ],
          topic: "Distribution (Demo)",
          kind: "problem",
          imageType: "problem_only",
          questions: [],
          detectedProblems: [],
          demoFallback: true,
        });
      }

      const publicMode = code === "DEMO";
      if (!publicMode && learningConfigured()) {
        throw new ApiError(403, "Open this classroom from your account.");
      }
      const member = publicMode ? null : requireMember(req, code, false);
      if (member) await reserveAi(member, 1);
      else if (!userKey) reservePublicScan(req);

      const result = await provider.scanWithMeta(image);
      const sourceLines = result.problemText?.trim()
        ? result.problemText.split(/\r?\n/)
        : result.lines.map((l) => l.latex);
      const questions = splitNumberedQuestions(sourceLines);
      return json({
        ...result,
        imageType: result.imageType ?? "problem_only",
        questions,
        detectedProblems: questions.map((q) => ({ number: String(q.number), text: q.text })),
      });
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
      return json({ error: "Transcription timed out. Please retry." }, { status: 504 });
    }
    return json({ error: "Could not transcribe this image. Please retry." }, { status: 503 });
  }
}
