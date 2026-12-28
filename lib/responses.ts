import { z } from "zod";
import { sampleEvent } from "./tourEvent";

const line = z.string().max(1200);
const skill = z.int().min(0).max(16);
const fraction = z.number().min(0).max(1);
const count = z.int().nonnegative();
export const correlationSchema = z.object({
  status: z.enum(["aligned", "partially_aligned", "unrelated"]),
  reason: z.string().trim().min(1).max(600),
  suggestedStartHint: z.string().trim().min(1).max(320).optional(),
  missingTokens: z.array(z.string().max(40)).max(8).optional(),
});
export const hintStartSchema = z.object({
  prompt: z.string().min(1).max(600),
  givensQuestion: z.string().min(1).max(400),
  goalQuestion: z.string().min(1).max(400),
  firstMoveTip: z.string().min(1).max(400),
});
export const workedSolutionSchema = z.object({
  topic: z.string().trim().min(1).max(120),
  problemRestated: z.string().trim().min(1).max(1200),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        work: z.string().trim().min(1).max(600),
        explanation: z.string().trim().min(1).max(600),
      }),
    )
    .min(1)
    .max(10),
  finalAnswer: z.string().trim().min(1).max(400),
  keyTakeaway: z.string().trim().min(1).max(500),
});
export const universalFinding = z.object({
  line: z.int().min(0).max(19).optional(),
  label: z.string().min(1).max(140),
  status: z.enum(["correct", "mistake", "check", "prompt"]),
  explanation: z.string().min(1).max(1000),
  hint: z.string().min(1).max(600).optional(),
});
export const universalAnalysis = z.object({
  topic: z.string().min(1).max(140),
  summary: z.string().min(1).max(1000),
  status: z.enum(["mistake", "correct", "needs-work", "unclear"]),
  firstIssueLine: z.int().min(-1).max(19),
  findings: z.array(universalFinding).max(12),
  guidingQuestion: z.string().min(1).max(600),
  hints: z.array(z.string().min(1).max(500)).min(1).max(3),
  nextStepPrompt: z.string().min(1).max(500),
  relatedPractice: z.string().min(1).max(500).optional(),
  correlation: correlationSchema.optional(),
  lessonSteps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(80),
        instruction: z.string().trim().min(1).max(400),
        why: z.string().trim().min(1).max(400),
        checkQuestion: z.string().trim().min(1).max(240).optional(),
      }),
    )
    .max(6)
    .optional(),
});
export const universalFollowUp = z.object({
  status: z.enum(["correct", "partial", "mistake", "explained"]),
  reply: z.string().min(1).max(1500),
  nextQuestion: z.string().max(500).optional(),
});
export const classroomSession = z.object({
  member: z
    .object({
      room: z.string().regex(/^[A-Z0-9-]{1,20}$/),
      scope: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      role: z.enum(["student", "teacher"]),
    })
    .nullable(),
  connected: z.boolean(),
  canScan: z.boolean().optional(),
  canTutor: z.boolean().optional(),
  accounts: z.boolean().optional(),
});
export const responses = {
  evaluate: z.object({
    trainingSize: count,
    correctSteps: count,
    labels: count,
    deferred: count,
    errors: count,
    checked: count,
    issued: count,
    rows: z
      .array(
        z.object({
          deferred: z.boolean(),
          caseId: count,
          expected: z.int(),
          predicted: z.int(),
          index: z.int(),
          found: z.int(),
          checked: z.boolean(),
        }),
      )
      .max(100),
  }),
  scan: z.object({
    lines: z
      .array(z.object({ latex: line, confidence: fraction.optional() }))
      .max(20),
    topic: z.string().max(140).optional(),
    kind: z.enum(["steps", "problem"]).optional(),
  }),
  transcribe: z.object({
    lines: z
      .array(z.object({ latex: line, confidence: fraction.optional() }))
      .max(20),
    topic: z.string().max(140).optional(),
    kind: z.enum(["steps", "problem"]).optional(),
    imageType: z.enum(["problem_only", "problem_with_work"]).optional(),
    problemText: z.string().max(3000).optional(),
    studentSteps: z.array(line).max(20).optional(),
    questions: z
      .array(z.object({ number: z.int().min(1).max(50), text: z.string().max(2400) }))
      .max(20),
    detectedProblems: z
      .array(z.object({ number: z.string().max(10), text: z.string().max(2400) }))
      .max(20)
      .optional(),
    demoFallback: z.boolean().optional(),
  }),
  "hint-start": hintStartSchema,
  "solve-first": workedSolutionSchema,
  tutor: universalAnalysis,
  "check-steps": universalAnalysis,
  "tutor-followup": universalFollowUp,
  diagnose: z.object({
    match: z
      .object({
        uncertain: z.boolean(),
        similarity: z.number().min(0).max(100),
        source: z.enum(["operation", "similarity"]).optional(),
        comparison: z.enum(["agrees","different","unclear","untrained","multiple","unverified"]).optional(),
      })
      .optional(),
    taxonomyId: line,
    passed: z.boolean(),
    id: z.uuid(),
    index: z.int().min(-1).max(19),
    skill,
    uncertain: z.boolean(),
    question: line,
    hints: z.array(line).length(3),
  }),
  "verify-step": z.object({ valid: z.boolean() }),
  "teacher/analytics": z.object({
    sampleEvent: sampleEvent.nullable(),
    temporary: z.boolean(),
    total: count,
    unclassified: count,
    rate: z.number().min(0).max(100).nullable(),
    rank: z
      .array(
        z.object({
          name: line,
          skill,
          n: count,
          pct: z.number().min(0).max(100),
        }),
      )
      .max(17),
    trend: z.array(z.object({ day: line }).catchall(z.number().nullable())).max(14),
  }),
  "teacher/warmup": z.object({
    items: z
      .array(
        z.object({ latex: line, question: line, skillName: line.optional() }),
      )
      .max(2),
  }),
};
