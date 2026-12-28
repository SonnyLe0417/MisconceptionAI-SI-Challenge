import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import {
  ApiError,
  joinClassroom,
  resetJoinLimits,
  sameOrigin,
  sessionCookie,
} from "../lib/access";
import { MathInputError, previewMath } from "../lib/expression";
import { stepReader } from "../lib/steps";
import { checkWorksheetProblem } from "../lib/worksheet-check";
import { diagnoseChange } from "../lib/classifier";
import { aiApiKey, provider } from "../lib/provider";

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
