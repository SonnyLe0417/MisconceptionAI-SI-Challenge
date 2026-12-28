import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import {
  ApiError,
  joinClassroom,
  getPublicScanStatus,
  reservePublicScan,
  reservePublicTutor,
  resetJoinLimits,
  resetPublicScanLimits,
  resetPublicTutorLimits,
  sameOrigin,
  sessionCookie,
} from "../lib/access";
import { MathInputError, previewMath } from "../lib/expression";
import { stepReader } from "../lib/steps";
import { checkWorksheetProblem } from "../lib/worksheet-check";
import { diagnoseChange } from "../lib/classifier";
import {
  aiApiKey,
  DemoProvider,
  extractJsonContent,
  looksOutsideExactMath,
  parseScanLines,
  parseScanResult,
  provider,
} from "../lib/provider";
import { universalAnalysis } from "../lib/responses";
import { tokenizeRichText } from "../lib/rich-text";
import { topics } from "../lib/topics";
import { WHITEBOARD_LESSONS, type BoardGuide } from "../lib/whiteboard-lessons";
import { requestOrigin, safeNextPath } from "../lib/learning-server";
import { detectObviousMismatch, extractMissingTokens, inferSkillFromTopic, splitNumberedQuestions } from "../lib/correlation";

function withEnv(vars: Record<string, string | undefined>, fn: () => void | Promise<void>) {
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const out = fn();
    if (out instanceof Promise) return out.finally(restore);
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test("sameOrigin blocks cross-site, mismatched origin, null origin, and bad referers", () => {
  withEnv({ APP_ORIGIN: undefined }, () => {
    const badHeaders: Record<string, string>[] = [
      { host: "app.example", "sec-fetch-site": "cross-site" },
      { host: "app.example", "sec-fetch-site": "same-site" },
      { host: "app.example", origin: "https://evil.example" },
      { host: "app.example", origin: "null" },
      { host: "app.example", referer: "https://evil.example/page" },
      { host: "app.example", referer: "not-a-valid-url" },
    ];
    for (const headers of badHeaders) {
      const req = new Request("https://app.example/api/diagnose", { headers });
      assert.throws(
        () => sameOrigin(req),
        (err: unknown) => err instanceof ApiError && err.status === 403,
      );
    }

    assert.doesNotThrow(() =>
      sameOrigin(
        new Request("https://app.example/api/diagnose", {
          headers: { host: "app.example", referer: "https://app.example/workspace" },
        }),
      ),
    );

    assert.doesNotThrow(() =>
      sameOrigin(
        new Request("http://localhost:3000/api/diagnose", {
          headers: {
            host: "app.example",
            "x-forwarded-proto": "https, http",
            origin: "https://app.example",
          },
        }),
      ),
    );
  });

  withEnv({ APP_ORIGIN: "https://school.example/" }, () => {
    assert.doesNotThrow(() =>
      sameOrigin(
        new Request("http://localhost:3000/api/diagnose", {
          headers: { origin: "https://school.example" },
        }),
      ),
    );
    assert.throws(
      () =>
        sameOrigin(
          new Request("http://localhost:3000/api/diagnose", {
            headers: { origin: "https://other.example" },
          }),
        ),
      (err: unknown) => err instanceof ApiError && err.status === 403,
    );
  });
});

test("sessionCookie enforces HttpOnly, SameSite=Strict, and Secure behind HTTPS proxy", () => {
  withEnv({ APP_ORIGIN: undefined, VERCEL: undefined }, () => {
    const req = new Request("http://localhost:3000/api/classroom/join", {
      headers: { host: "localhost:3000", "x-forwarded-proto": "https" },
    });
    const header = sessionCookie(req, "token-value");
    assert.match(header, /HttpOnly; SameSite=Strict/);
    assert.match(header, /; Secure$/);
  });
});

test("joinClassroom rate-limits repeated failed credential attempts", () => {
  const valid = randomBytes(32).toString("base64url");
  const secret = randomBytes(32).toString("base64url");
  const room = "SEC-TEST";
  withEnv(
    {
      CLASSROOM_SESSION_SECRET: secret,
      CLASSROOM_MEMBERS_JSON: JSON.stringify([
        {
          room,
          member: "student1",
          role: "student",
          digest: createHash("sha256").update(valid).digest("hex"),
        },
      ]),
    },
    () => {
      resetJoinLimits();
      try {
        for (let i = 0; i < 15; i++) {
          assert.throws(
            () => joinClassroom(room, "wrong-credential-" + i),
            (err: unknown) => err instanceof ApiError && err.status === 403,
          );
        }
        assert.throws(
          () => joinClassroom(room, valid),
          (err: unknown) =>
            err instanceof ApiError && err.status === 429 && err.retryAfter === 60,
        );
      } finally {
        resetJoinLimits();
      }
    },
  );
});

test("math engine and classifier handle adversarial inputs safely and quickly", () => {
  const inputs = [
    "2^(2^(2^(2^2)))",
    "2^128^128",
    "(1+1)^128*(1+1)^128*(1+1)^128",
    "(".repeat(32) + "1" + ")".repeat(32),
    "(".repeat(100) + "1" + ")".repeat(100),
    "|".repeat(50),
    "-".repeat(199) + "1",
    "+".repeat(199) + "1",
    "√".repeat(199) + "1",
    "1/0",
    "0^0",
    "0^-1",
    "√(-4)",
    "__proto__=1",
    "constructor=1",
    "toString=1",
    "1.",
    ".",
    "1\0+2",
    "a".repeat(200),
    "mean(" + "1,".repeat(90) + "1)",
  ];
  const started = performance.now();
  for (const raw of inputs) {
    previewMath(raw);
    try {
      stepReader()(raw);
    } catch (err) {
      assert.ok(
        err instanceof MathInputError,
        `Unexpected error on ${JSON.stringify(raw)}: ${String(err)}`,
      );
    }
    checkWorksheetProblem({
      label: "",
      kind: "single",
      lines: [
        { math: raw, unreadable: false },
        { math: "0", unreadable: false },
      ],
    });
    diagnoseChange(raw, "0");
  }
  assert.ok(performance.now() - started < 1500, "Adversarial inputs ran too slowly");
});

test("provider reads env dynamically and strips trailing slashes from AI_BASE_URL", async () => {
  const seenUrls: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    seenUrls.push(String(input));
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ skill: 0 }) } }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };
  try {
    await withEnv(
      {
        AI_PROVIDER: "openai",
        AI_API_KEY: "test-key",
        GEMINI_API_KEY: undefined,
        AI_BASE_URL: "https://proxy.example/v1///",
      },
      async () => {
        assert.equal(aiApiKey(), "test-key");
        const result = await provider.inspect(["2(x+3)=14", "2x+3=14"]);
        assert.equal(result.skill, 0);
      },
    );
    assert.deepEqual(seenUrls, ["https://proxy.example/v1/chat/completions"]);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("reservePublicScan enforces per-IP limits and isolates clients", () => {
  resetPublicScanLimits();
  try {
    const reqA = () =>
      new Request("https://app.example/api/scan", {
        headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
      });
    const reqB = () =>
      new Request("https://app.example/api/scan", {
        headers: { "x-forwarded-for": "203.0.113.20" },
      });
    for (let i = 0; i < 3; i++) {
      assert.doesNotThrow(() => reservePublicScan(reqA()));
    }
    assert.throws(
      () => reservePublicScan(reqA()),
      (err: unknown) =>
        err instanceof ApiError && err.status === 429 && (err.retryAfter ?? 0) >= 60,
    );
    assert.doesNotThrow(() => reservePublicScan(reqB()));
  } finally {
    resetPublicScanLimits();
  }
});

test("parseScanLines accepts flexible boxes, strips delimiters, and bounds input", () => {
  const parsed = parseScanLines({
    lines: [
      { latex: "$2(x+3)=14$", box: [232, 69, 401, 462], confidence: 98 },
      { latex: "\\(2x+3=14\\)", confidence: 0.91 },
      { latex: "   " },
      { latex: "$$x=11/2$$", box: [0, 0, 1, 1], extra: "ignored" },
    ],
  });
  assert.deepEqual(parsed, [
    { latex: "2(x+3)=14", confidence: 0.98 },
    { latex: "2x+3=14", confidence: 0.91 },
    { latex: "x=11/2" },
  ]);
  assert.throws(() =>
    parseScanLines({ lines: Array.from({ length: 21 }, () => ({ latex: "1+1" })) }),
  );
  assert.throws(() => parseScanLines({ lines: [{ latex: "x".repeat(1201) }] }));
});

test("looksOutsideExactMath routes word problems and advanced math while keeping exact math local", () => {
  assert.equal(looksOutsideExactMath(["2(x + 3) = 14", "2x + 3 = 14"]), false);
  assert.equal(looksOutsideExactMath(["1/2 + 1/3", "2/5"]), false);
  assert.equal(looksOutsideExactMath(["area of a 4 by 5 rectangle"]), false);
  assert.equal(looksOutsideExactMath(["20% of 80"]), false);
  assert.equal(looksOutsideExactMath(["f(x) = 3000(0.8^x)"]), true);
  assert.equal(looksOutsideExactMath(["x^2 + 5x + 6 = 0", "f'(x) = 2x + 5"]), true);
  assert.equal(looksOutsideExactMath(["Idk"]), true);
  assert.equal(
    looksOutsideExactMath(["Ants word problem: hour 1 = 2400, ratio 0.8"]),
    true,
  );
  assert.equal(looksOutsideExactMath(["2x + 3 < 9"]), true);
  assert.equal(looksOutsideExactMath(["x^2 + 5x + 6 = 0", "(x+2)(x+4) = 0"]), true);
  assert.equal(looksOutsideExactMath(["2x + 3y = 10", "x - y = 2"]), true);
  assert.equal(looksOutsideExactMath(["2(x + 3"]), false);
  for (const topic of topics) {
    assert.equal(looksOutsideExactMath(topic.lines), false, topic.title[0]);
  }
});

test("reservePublicTutor enforces per-IP limits and isolates clients", () => {
  resetPublicTutorLimits();
  try {
    const reqA = () =>
      new Request("https://app.example/api/tutor", {
        headers: { "x-forwarded-for": "198.51.100.10" },
      });
    const reqB = () =>
      new Request("https://app.example/api/tutor", {
        headers: { "x-forwarded-for": "198.51.100.20" },
      });
    for (let i = 0; i < 30; i++) {
      assert.doesNotThrow(() => reservePublicTutor(reqA()));
    }
    assert.throws(
      () => reservePublicTutor(reqA()),
      (err: unknown) =>
        err instanceof ApiError && err.status === 429 && err.retryAfter === 60,
    );
    assert.doesNotThrow(() => reservePublicTutor(reqB()));
  } finally {
    resetPublicTutorLimits();
  }
});

test("universalAnalysis validates structured AI tutor responses", () => {
  const valid = universalAnalysis.safeParse({
    topic: "Sequences & Domain",
    summary: "Strong exponential setup; check domain order and continuity.",
    status: "needs-work",
    firstIssueLine: 1,
    findings: [
      {
        line: 0,
        label: "Ants model",
        status: "correct",
        explanation: "Ratio 0.8 and Figure 0 = 3000 match the data.",
      },
      {
        line: 1,
        label: "Domain interval",
        status: "mistake",
        explanation: "Interval notation must go from smallest to largest.",
        hint: "Try starting at 1 and going toward +infinity.",
      },
    ],
    guidingQuestion: "Should the ant graph be discrete or continuous?",
    hints: ["Can you have half an ant?", "Look at how often counts occur.", "Compare dots vs a solid curve."],
    nextStepPrompt: "Rewrite the domain or ask why…",
  });
  assert.equal(valid.success, true);
  assert.equal(universalAnalysis.safeParse({ topic: "Missing fields" }).success, false);
});

test("universalAnalysis accepts valid lessonSteps and stays valid when omitted", () => {
  const base = {
    topic: "Linear Equations",
    summary: "Walk through isolating x step by step.",
    status: "needs-work" as const,
    firstIssueLine: -1,
    findings: [],
    guidingQuestion: "What should you do to the parentheses first?",
    hints: ["Distribute first.", "Combine like terms.", "Isolate x."],
    nextStepPrompt: "Try step 1 on your paper.",
  };
  assert.equal(universalAnalysis.safeParse(base).success, true);

  const withSteps = universalAnalysis.safeParse({
    ...base,
    lessonSteps: [
      {
        title: "Distribute",
        instruction: "Multiply `2` by both `x` and `3` in `2(x + 3) = 14`.",
        why: "Distribution applies the factor to every term inside the parentheses.",
        checkQuestion: "What do you get after distributing `2`?",
      },
      {
        title: "Subtract 6",
        instruction: "Subtract `6` from both sides.",
        why: "Keeping both sides balanced isolates the `2x` term.",
      },
    ],
  });
  assert.equal(withSteps.success, true);

  const tooMany = universalAnalysis.safeParse({
    ...base,
    lessonSteps: Array.from({ length: 7 }, (_, i) => ({
      title: `Step ${i + 1}`,
      instruction: "Do the step.",
      why: "Because it keeps the equation balanced.",
    })),
  });
  assert.equal(tooMany.success, false);
});

test("extractJsonContent unwraps code fences and text arrays and rejects empty content", () => {
  assert.deepEqual(
    extractJsonContent("```json\n{\"lines\":[{\"latex\":\"1+1\"}]}\n```"),
    { lines: [{ latex: "1+1" }] },
  );
  assert.deepEqual(
    extractJsonContent([{ text: "{\"skill\":" }, { text: "0}" }]),
    { skill: 0 },
  );
  assert.deepEqual(
    extractJsonContent("{\"summary\":\"Domain is [1, \\infty)\"}"),
    { summary: "Domain is [1, \\infty)" },
  );
  assert.throws(() => extractJsonContent(""));
  assert.throws(() => extractJsonContent(null));
});

test("aiApiKey falls back to OPENAI_API_KEY when AI_API_KEY is unset", () => {
  withEnv(
    {
      AI_PROVIDER: undefined,
      AI_API_KEY: undefined,
      OPENAI_API_KEY: "openai-env-key",
      GEMINI_API_KEY: undefined,
    },
    () => {
      assert.equal(aiApiKey(), "openai-env-key");
    },
  );
  withEnv(
    {
      AI_PROVIDER: "openai",
      AI_API_KEY: "",
      OPENAI_API_KEY: "openai-env-key-2",
      GEMINI_API_KEY: "gemini-env-key",
    },
    () => {
      assert.equal(aiApiKey(), "openai-env-key-2");
    },
  );
});

test("tokenizeRichText safely parses inline math, bold spans, unmatched tokens, and inert HTML", () => {
  assert.deepEqual(tokenizeRichText(""), []);
  assert.deepEqual(
    tokenizeRichText("Check `2x + 3 = 14` and **distribution** <script>alert(1)</script>"),
    [
      { kind: "text", value: "Check " },
      { kind: "code", value: "2x + 3 = 14" },
      { kind: "text", value: " and " },
      { kind: "bold", value: "distribution" },
      { kind: "text", value: " <script>alert(1)</script>" },
    ],
  );
  assert.deepEqual(tokenizeRichText("Solve $x^2 + 1 = 0$ next"), [
    { kind: "text", value: "Solve " },
    { kind: "code", value: "x^2 + 1 = 0" },
    { kind: "text", value: " next" },
  ]);
  assert.deepEqual(tokenizeRichText("Costs $115.50 per week"), [
    { kind: "text", value: "Costs $115.50 per week" },
  ]);
  assert.deepEqual(tokenizeRichText("Between $5 and $10 total"), [
    { kind: "text", value: "Between $5 and $10 total" },
  ]);
  assert.deepEqual(tokenizeRichText("Escaped \\$x^2$ and unclosed $x+1"), [
    { kind: "text", value: "Escaped $x^2$ and unclosed $x+1" },
  ]);
  assert.deepEqual(tokenizeRichText("unclosed `tick and **bold"), [
    { kind: "text", value: "unclosed `tick and **bold" },
  ]);
  assert.deepEqual(tokenizeRichText("empty `` and **** stay text"), [
    { kind: "text", value: "empty `` and **** stay text" },
  ]);
});

test("WHITEBOARD_LESSONS defines 5 bilingual guided lessons with valid guides and 3 hints each", () => {
  const validGuides = new Set<BoardGuide>([
    "dots",
    "lines",
    "grid",
    "area",
    "fractions",
    "number-line",
    "axes",
    "triangle",
  ]);
  assert.equal(WHITEBOARD_LESSONS.length, 5);
  const ids = new Set<string>();
  for (const lesson of WHITEBOARD_LESSONS) {
    assert.ok(lesson.id && !ids.has(lesson.id), `Duplicate or empty id: ${lesson.id}`);
    ids.add(lesson.id);
    assert.ok(validGuides.has(lesson.guide), `Invalid guide: ${lesson.guide}`);
    assert.ok(lesson.label[0].trim() && lesson.label[1].trim());
    assert.ok(lesson.topic[0].trim() && lesson.topic[1].trim());
    assert.ok(lesson.prompt[0].trim() && lesson.prompt[1].trim());
    assert.equal(lesson.hints.length, 3);
    for (const [en, es] of lesson.hints) {
      assert.ok(en.trim().length > 0 && es.trim().length > 0);
    }
  }
});

test("DemoProvider.inspect allows separate true constant equalities but still flags false ones", async () => {
  const demo = new DemoProvider();
  const separate = await demo.inspect(["2+2=4", "3+2=5"]);
  assert.equal(separate.index, -1);

  const wrong = await demo.inspect(["2+2=4", "2+2=5"]);
  assert.equal(wrong.index, 1);
});

test("safeNextPath allows local paths and rejects open redirects and control characters", () => {
  assert.equal(safeNextPath("/classroom"), "/classroom");
  assert.equal(safeNextPath("/workspace"), "/workspace");
  assert.equal(safeNextPath("/library"), "/library");
  assert.equal(safeNextPath("  /library  "), "/library");
  assert.equal(safeNextPath("//evil.com"), "/classroom");
  assert.equal(safeNextPath("https://evil.com"), "/classroom");
  assert.equal(safeNextPath("/foo\\bar"), "/classroom");
  assert.equal(safeNextPath("/classroom\nLocation: evil"), "/classroom");
  assert.equal(safeNextPath("/" + "a".repeat(125)), "/classroom");
  assert.equal(safeNextPath("", "/workspace"), "/workspace");
  assert.equal(safeNextPath(null, "/workspace"), "/workspace");
});

test("requestOrigin honors APP_ORIGIN and forwarded proxy headers", () => {
  withEnv({ APP_ORIGIN: "https://school.example/app" }, () => {
    const req = new Request("http://localhost:3000/api/learn");
    assert.equal(requestOrigin(req), "https://school.example");
  });
  withEnv({ APP_ORIGIN: undefined }, () => {
    const req = new Request("http://localhost:3000/api/learn", {
      headers: {
        host: "misconception.example",
        "x-forwarded-proto": "https, http",
      },
    });
    assert.equal(requestOrigin(req), "https://misconception.example");
    const plain = new Request("http://127.0.0.1:3000/api/learn", {
      headers: { host: "127.0.0.1:3000" },
    });
    assert.equal(requestOrigin(plain), "http://127.0.0.1:3000");
  });
});

test("splitNumberedQuestions extracts multiple numbered problems and ignores single prompts", () => {
  assert.deepEqual(splitNumberedQuestions(["Solve 2x + 3 = 11"]), []);
  const questions = splitNumberedQuestions([
    "1. First question: f(3) = 10 and f(8) = 7.",
    "2. Second question: ants count 2400, 1920, 1536.",
    "3. Third question: hexagon perimeter pattern.",
    "4. Fourth question: starts with $115.50 at week 7.",
  ]);
  assert.equal(questions.length, 4);
  assert.equal(questions[0].number, 1);
  assert.match(questions[0].text, /f\(3\) = 10/);
  assert.equal(questions[3].number, 4);
  assert.match(questions[3].text, /115\.50/);

  // Must NOT falsely split "... f(8) = 7. Find ..." into Question 7!
  const tricky = splitNumberedQuestions([
    "1. Geometric sequence: f(3) = 10 and f(8) = 7. Find the common ratio.",
    "2. Ants count: 2400, 1920, 1536. Find Figure 0.",
  ]);
  assert.equal(tricky.length, 2);
  assert.equal(tricky[0].number, 1);
  assert.match(tricky[0].text, /Find the common ratio/);
  assert.equal(tricky[1].number, 2);
});

test("detectObviousMismatch flags unrelated arithmetic against word problems without false positives", () => {
  const wordProblem =
    "1. First question: geometric sequence with f(3) = 10 and f(8) = 7. Find the common ratio. 2. Second question: 2400 ants, 1920 ants, 1536 ants, ratio 0.8, Figure 0 = 3000.";
  const unrelated = detectObviousMismatch(wordProblem, ["2 + 2 = 4", "2 + 3 = 5"]);
  assert.ok(unrelated);
  assert.equal(unrelated.status, "unrelated");

  const unrelated2 = detectObviousMismatch(wordProblem, ["2+1=3", "2+2=4"]);
  assert.ok(unrelated2);
  assert.equal(unrelated2.status, "unrelated");

  assert.equal(detectObviousMismatch(wordProblem, ["f(3) = 10", "f(8) = 7"]), null);
  assert.equal(detectObviousMismatch(wordProblem, ["2400 - 1920 = 480"]), null);
  assert.equal(detectObviousMismatch("Compute 2 + 3", ["2 + 3 = 5"]), null);
});

test("extractMissingTokens highlights concrete problem givens missing from student work", () => {
  const missing = extractMissingTokens(
    "1. Geometric sequence: f(3) = 10 and f(8) = 7. Find the common ratio.",
    ["2 + 2 = 4", "2 + 3 = 5"],
  );
  assert.ok(missing.includes("f(3)"));
  assert.ok(missing.includes("f(8)"));
  assert.ok(missing.includes("10"));
  assert.ok(missing.includes("7"));
  const partial = extractMissingTokens(
    "1. Geometric sequence: f(3) = 10 and f(8) = 7.",
    ["f(3) = 10"],
  );
  assert.ok(!partial.includes("f(3)"));
  assert.ok(partial.includes("f(8)"));
});

test("inferSkillFromTopic maps misconception labels cleanly", () => {
  assert.equal(inferSkillFromTopic("Distribution").id, "MC-DISTRIBUTION");
  assert.equal(inferSkillFromTopic("Adding fractions").id, "MC-FRACTIONS");
  assert.equal(inferSkillFromTopic("Pythagorean geometry").id, "MC-GEOMETRY");
  assert.equal(inferSkillFromTopic("MC-NEGATIVE-SIGNS").id, "MC-NEGATIVE-SIGNS");
});

test("parseScanResult preserves imageType, problemText, and studentSteps", () => {
  const parsed = parseScanResult({
    lines: [{ latex: "2x+4=10" }, { latex: "2x=14" }],
    topic: "Linear equations",
    kind: "steps",
    imageType: "problem_with_work",
    problemText: "Solve 2x + 4 = 10",
    studentSteps: ["2x + 4 = 10", "2x = 14"],
  });
  assert.equal(parsed.imageType, "problem_with_work");
  assert.equal(parsed.problemText, "Solve 2x + 4 = 10");
  assert.deepEqual(parsed.studentSteps, ["2x + 4 = 10", "2x = 14"]);

  const derived = parseScanResult({
    problemText: "1. Solve 2x=6\n2. Solve 3x=9",
    imageType: "problem_only",
  });
  assert.deepEqual(derived.lines, [
    { latex: "1. Solve 2x=6" },
    { latex: "2. Solve 3x=9" },
  ]);

  const strLines = parseScanResult({ lines: ["2x + 3 = 11", "2x = 8"] });
  assert.deepEqual(strLines.lines, [
    { latex: "2x + 3 = 11" },
    { latex: "2x = 8" },
  ]);

  const qLines = parseScanResult({ questions: [{ text: "1. Find x" }] });
  assert.deepEqual(qLines.lines, [{ latex: "1. Find x" }]);

  assert.throws(() => parseScanResult(null));
  assert.throws(() => parseScanResult({}));
});

test("user API key encryption round-trips and rejects tampering", async () => {
  const { encryptApiKey, decryptApiKey } = await import("../lib/user-api-key");
  const sample = "AIzaSyFakeTestKey1234567890";
  const packed = encryptApiKey(sample);
  assert.notEqual(packed, sample);
  assert.equal(decryptApiKey(packed), sample);
  assert.equal(decryptApiKey(packed.slice(0, -1) + (packed.endsWith("A") ? "B" : "A")), null);
});

test("getPublicScanStatus tracks the 3 scans per day public limit", () => {
  resetPublicScanLimits();
  try {
    const req = () =>
      new Request("https://app.example/api/transcribe", {
        headers: { "x-forwarded-for": "198.51.100.42" },
      });
    assert.equal(getPublicScanStatus(req()).limit, 3);
    assert.equal(getPublicScanStatus(req()).remaining, 3);
    reservePublicScan(req());
    assert.equal(getPublicScanStatus(req()).remaining, 2);
    reservePublicScan(req());
    reservePublicScan(req());
    assert.equal(getPublicScanStatus(req()).remaining, 0);
  } finally {
    resetPublicScanLimits();
  }
});
