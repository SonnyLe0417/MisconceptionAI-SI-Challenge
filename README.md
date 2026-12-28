# MisconceptionAI

**Interactive math feedback that helps students find and revise their first incorrect step.**

MisconceptionAI is an educational prototype for practicing mathematical reasoning. A learner can enter or scan work, inspect a possible first error, explore an interactive model, and test a correction. Teachers can review class patterns and create discussion prompts.

The app provides a guided demo with synthetic examples and classroom data. It does not establish learning gains, and its suggested misconception is not a grade.

## Try it locally

Requirements: Node.js 22 and npm.

```sh
git clone https://github.com/SonnyLe0417/MisconceptionAI-SI-Challenge.git
cd MisconceptionAI
npm ci
cp .env.example .env
npm run setup
npm run dev
```

Open <http://localhost:3000>. Choose **Try Student Workspace** to enter or upload your own math work, or **Try Sample Problem** to follow the prepared walkthrough. The core guided walkthrough requires no API key or account.

`npm run setup` creates and seeds the local SQLite database. The public demo uses prepared transcriptions and synthetic classroom data. Entered guest work and demo uploads are not saved as worksheet records.

## Learning flow

- Compare consecutive math steps and flag the first change the exact checker cannot verify.
- See accepted earlier work and set later steps aside while reviewing the first error.
- Use a guided question, optional hints, and interactive visual models.
- Enter a correction for the checker to verify.
- When a misconception has clear mathematical evidence, try related problems with new values.
- Review classroom summaries and short discussion prompts using demo data.

Topics include distribution, fractions, negative signs, operation order, equations, decimals, percentages, powers, ratios, geometry, and data.

## How the checker works (Hybrid Neuro-Symbolic Architecture)

MisconceptionAI pairs a **deterministic symbolic math core** with **optional Universal AI tutoring and multimodal OCR**, clearly badging which mode reviewed each submission:

1. **Exact symbolic verification (zero hallucination):** The local symbolic checker evaluates exact rational arithmetic and supported single-variable affine expressions and equations across 17 core skills (including distribution, fractions, negative signs, operation order, equations, decimals, percentages, powers, ratios, mean, and rectangle measurements). Hints for core skills pass an allowlist blocking digits and equations. When evidence is weak, the checker explicitly defers to a general prompt.
2. **Verbatim OCR, solve-first walkthrough & Socratic coaching (any math topic):** Work outside single-variable exact checks — word problems, sequences, functions, piecewise rules, quadratics, inequalities, geometry, trigonometry, logarithms, calculus, and statistics — supports verbatim multi-question photo transcription (`POST /api/transcribe`), step-by-step worked solutions (`POST /api/solve-first`), and mistake checking with a mandatory **Correlation Gate** (`POST /api/check-steps`) that catches unrelated arithmetic (such as `2 + 2 = 4` on a word problem) before grading. Multimodal fallback tutoring (`POST /api/tutor`) and follow-up Q&A (`POST /api/tutor-followup`) handle diagrams and graphs alongside typed steps.
3. **Interactive SVG Visual Concept Bridges & BKT Adaptive Practice:** When a misconception is diagnosed in `/workspace` or practiced in `/practice`, parameterized pure-SVG models (**Area Model**, **Balance Scale**, **Fraction Bars**, and **Number Line**) illustrate the concept using `?` placeholders so students still do the thinking. Fixed mistakes link directly into two BKT-calibrated follow-up problems.
4. **Live Student → Teacher telemetry sync:** Anonymized `{ classCode, skill, misconceptionId, resolved, timestamp }` events sync instantly from `/workspace` and `/practice` to `/teacher` via `localStorage` and `BroadcastChannel("misconception-telemetry")`, updating KPIs, charts, and a **Live Activity** indicator even with no external database connected.
5. **Live Guardrail & Evaluation Lab (`/impact`):** Interactive stress tests let visitors test prompt-injection blocking, correlation gating, and first-error isolation live alongside synthetic regression benchmarks, viability/limitations disclosures, and research citations.
6. **Bring Your Own API Key (BYOK) & public scan cap (`/settings`):** The public server key is capped at **3 image scans per day** per client (`reservePublicScan`). Users can add their own Google Gemini or OpenAI API key, encrypted at rest with **AES-256-GCM** on the server (`POST /api/user-key`), for unlimited scans without ever returning raw keys to the browser.

The core misconception classifier has 136 synthetic training pairs across six labels using a nearest-centroid model over character-pattern and number-reuse features. Separate mathematical pattern rules supply stronger evidence when a specific operation matches; similarity alone does not assign a diagnosis.

The adaptive practice estimate uses a Bayesian knowledge tracing update. Its initial probability and assumed slip, guess, and learning rates are illustrative. They have not been calibrated with students, so the displayed percentage should not be treated as a validated mastery measure.

## Configuration

Copy `.env.example` to `.env`. Leave `AI_PROVIDER=demo` for offline demo mode. Keep API keys on the server and out of source control.

To enable automatic photo transcription and Universal AI tutoring for any math topic, configure `GEMINI_API_KEY` (or `AI_API_KEY` / `OPENAI_API_KEY`). Gemini prioritizes `gemini-3.5-flash-lite` (with `gemini-3.1-flash-lite` backup) for fast OCR and tutoring; set `GEMINI_FORCE_MODEL=1` to force a custom `GEMINI_MODEL` first:

```dotenv
AI_PROVIDER=openai
AI_API_KEY=your-openai-key
AI_BASE_URL=https://api.openai.com/v1
VISION_MODEL=gpt-4o-mini
CLASSIFIER_MODEL=gpt-4o-mini
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

To use Gemini as the primary provider instead, set `AI_PROVIDER=gemini`. It uses Google’s OpenAI-compatible endpoint:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Signed-in worksheet photo scanning (`/api/worksheets`) uses `OPENAI_API_KEY` (OpenAI GPT-6 Luna) when set, and automatically falls back to the configured `AI_API_KEY` / `GEMINI_API_KEY` provider otherwise. Guest image scans and universal tutoring use bounded in-memory per-IP and global rate limits, and guest work is never persisted to a database or used for model training. Connected requests are sent to the configured provider; review provider retention and school approval before using real student work.

## Security protections

- HTTP security headers in `next.config.ts`: strict Content-Security-Policy (`connect-src 'self' data: blob:`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, and conditional HSTS.
- Proxy-aware CSRF origin validation (`sameOrigin`), `HttpOnly; SameSite=Strict` cookies, streaming JSON body size limits, SSRF redirect blocking (`redirect: "error"`), CSV formula neutralization, and safe React rendering (no raw HTML injection).
- Bounded brute-force rate limiting on classroom join attempts (`joinClassroom`), a **3 scans/day** cap on public-key OCR (`reservePublicScan`), bounded per-IP and global limits on Universal AI tutoring (`reservePublicTutor`), and **AES-256-GCM** encrypted server-side storage for user-supplied API keys (`/api/user-key`).
- Row-level security (RLS) on the hosted Supabase learning schema with server-only access.

Private classrooms require a configured account service and durable storage. The repository includes Supabase migrations and setup guidance in [`supabase/README.md`](supabase/README.md). Review and apply migrations to an isolated project first. Do not enable public registration or use real student data until the deployment, access rules, consent, retention, and deletion processes have been reviewed by the responsible school adults. The SQLite setup is for local development.

## Testing

```sh
npm test
npx tsc --noEmit
npm run build
```

For browser checks, install Playwright Chromium and run the app:

```sh
npx playwright install chromium
npm run dev
```

In a second terminal:

```sh
node tests/smoke.mjs http://localhost:3000
node tests/judge.mjs http://localhost:3000
node tests/topics.mjs http://localhost:3000
node tests/challenge.mjs http://localhost:3000
```

Other browser scripts in `tests/` cover transcription, workspace, comparison, review, and teacher flows. `tests/local-checks.mjs` exercises private classroom behavior and requires an isolated test database. Avoid pointing tests or migrations at a production database.

## Evidence and limitations

The Impact page includes two distinct synthetic test sets. A 300-case worksheet suite checks valid work, first-error locations, and invalid or unsupported examples. A 170-pair transition suite checks whether the expected misconception label matches. On the current implementation, 135 of those 170 labels match. These are fixed software regression examples, not classroom observations or estimates of performance on new student work.

The prepared comparison lab shows why two identical final answers can conceal different intermediate steps. The blind review lets a person inspect selected examples before revealing the demo decision. Neither feature proves what a real student was thinking.

There is no classroom learning study in this repository. A school-approved pilot would be needed to evaluate independent corrections, later transfer, teacher time, accessibility, and student comfort. OCR accuracy, model bias, and performance across new handwritten work also need separate evaluation.

## Project structure

- `app/` — Next.js pages, UI, API routes, and classroom tools
- `lib/` — math checking, misconception patterns, practice, and data access
- `prisma/` — local SQLite schema and seed script
- `supabase/` — hosted classroom setup and migrations
- `tests/` — unit, browser, and isolated integration checks
- `competition/workbook.html` — a local team-planning workbook

## Competition workbook

Open `competition/workbook.html` in a browser to use the local workbook. It does not upload or autosave entries. Download your draft to keep it. Do not commit completed drafts, personal team details, or identifiable student work.

The workbook is a planning aid, not a finished submission. Teams should write and verify their own proposal, describe their actual contributions and deployment, test the team-created video link, and check the current [Student Standard requirements](https://orise.orau.gov/si-challenge/complete-the-challenge/requirements.html) and [scoring guide](https://orise.orau.gov/si-challenge/resources/scoring-guides.html).
