export type CorrelationStatus = "aligned" | "partially_aligned" | "unrelated";

export type CorrelationResult = {
  status: CorrelationStatus;
  reason: string;
  suggestedStartHint?: string;
  missingTokens?: string[];
};

export type NumberedQuestion = {
  number: number;
  text: string;
};

const QUESTION_START_RE = /^(?:question\s+(\d+)\s*[:.)-]|#?(\d+)\s*[.)])\s+(.+)$/i;
const SIMPLE_CONST_EQ_RE =
  /^\s*\d+(?:\.\d+)?\s*[+\-×÷−*/]\s*\d+(?:\.\d+)?\s*=\s*-?\d+(?:\.\d+)?\s*$/;

/**
 * Splits transcribed OCR lines into numbered questions when 2+ distinct
 * numbered items are detected (e.g. "1. ...", "2) ...", "Question 3: ...").
 */
export function splitNumberedQuestions(lines: string[]): NumberedQuestion[] {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if (!cleaned.length) return [];

  // First try line-anchored numbered starts (avoids splitting "... = 7. Find ..." inside a question)
  const parseAnchored = (source: string[]): NumberedQuestion[] => {
    const out: NumberedQuestion[] = [];
    let current: NumberedQuestion | null = null;
    for (const line of source) {
      const match = QUESTION_START_RE.exec(line);
      if (match) {
        const num = Number(match[1] ?? match[2]);
        const rest = match[3].trim();
        if (
          Number.isInteger(num) &&
          num >= 1 &&
          num <= 50 &&
          rest.length >= 4 &&
          (!current || num === current.number + 1 || (num > current.number && num - current.number <= 2))
        ) {
          if (current) out.push(current);
          current = { number: num, text: `${num}. ${rest}` };
          continue;
        }
      }
      if (current) {
        current.text = `${current.text}\n${line}`;
      }
    }
    if (current) out.push(current);
    return new Set(out.map((q) => q.number)).size >= 2 ? out : [];
  };

  const direct = parseAnchored(cleaned);
  if (direct.length >= 2) return direct;

  // Fallback: inline split only when sequential "1. ... 2. ... 3. ..." appears in a single line
  const joined = cleaned.join("\n");
  const starts: { num: number; idx: number }[] = [];
  let expected = 1;
  let pos = 0;
  while (expected <= 20) {
    const m = new RegExp(`(?:^|\\s)(${expected})[.)]\\s+(?=[A-Za-z])`).exec(joined.slice(pos));
    if (!m) break;
    const idx = pos + m.index + (/^\s/.test(m[0]) ? 1 : 0);
    starts.push({ num: expected, idx });
    pos = idx + 2;
    expected++;
  }
  if (starts.length >= 2) {
    return starts.map((s, i) => ({
      number: s.num,
      text: joined.slice(s.idx, starts[i + 1]?.idx ?? joined.length).trim(),
    }));
  }
  return [];
}

function extractNumbers(text: string): number[] {
  // Remove leading question numbers like "1. ", "2) " so indices don't falsely match.
  const withoutIndices = text.replace(/(?:^|\n)\s*\d+\s*[.)]\s+/g, " ");
  const matches = withoutIndices.match(/\d+(?:\.\d+)?/g) ?? [];
  return matches.map(Number).filter((n) => Number.isFinite(n));
}

function extractSignificantNumbers(text: string): Set<number> {
  return new Set(extractNumbers(text).filter((n) => n >= 10 || !Number.isInteger(n)));
}

/**
 * Deterministic safety net that catches obviously unrelated simple arithmetic
 * (e.g. "2+2=4", "2+3=5") submitted against a word problem or multi-part prompt.
 * Returns null when the submission may plausibly relate to the problem (so the
 * LLM correlation gate handles nuanced checking).
 */
export function detectObviousMismatch(
  confirmedProblem: string,
  studentWork: string[],
): CorrelationResult | null {
  const problem = confirmedProblem.trim();
  const workLines = studentWork.map((l) => l.trim()).filter(Boolean);
  if (problem.length < 20 || !workLines.length) return null;

  const hasWords = /[a-zA-Z]{2,}/.test(problem);
  if (!hasWords) return null;

  const allSimpleConstEq = workLines.every((line) => SIMPLE_CONST_EQ_RE.test(line));
  if (!allSimpleConstEq) return null;

  const problemSig = extractSignificantNumbers(problem);
  const workNums = new Set(workLines.flatMap(extractNumbers));
  const sharesSignificant = Array.from(workNums).some((n) => problemSig.has(n));

  const isLongWordProblem = problem.length >= 45 && (problem.match(/[a-zA-Z]{2,}/g)?.length ?? 0) >= 6;
  const allSmallWork = Array.from(workNums).every((n) => Number.isInteger(n) && n >= 0 && n <= 9);

  // Check for literal exact equation occurrence inside problem (e.g. "2+2=4" explicitly asked)
  const normalizedProblem = problem.replace(/\s+/g, "");
  const anyExactInProblem = workLines.some((line) =>
    normalizedProblem.includes(line.replace(/\s+/g, "")),
  );
  if (anyExactInProblem) return null;

  const problemAll = new Set(extractNumbers(problem));
  const sharesAny = Array.from(workNums).some((n) => problemAll.has(n));

  const clearlyUnrelated =
    (isLongWordProblem && allSmallWork && !sharesSignificant) ||
    (!sharesAny && problemAll.size > 0);

  if (!clearlyUnrelated) return null;

  const preview = workLines.slice(0, 3).join(", ");
  return {
    status: "unrelated",
    reason: `Your steps (${preview}) are mathematically true on their own, but they don’t use the numbers, variables, or relationships from the confirmed problem.`,
    suggestedStartHint:
      "Re-read the confirmed problem at the top. Start by listing the given quantities or writing the relationship described in the question.",
    missingTokens: extractMissingTokens(confirmedProblem, studentWork),
  };
}

/**
 * Extracts up to 6 concrete quantities/variables/function values from the
 * confirmed problem that do not appear in the student's work.
 */
export function extractMissingTokens(
  confirmedProblem: string,
  studentWork: string[],
): string[] {
  const workJoined = studentWork.join(" ").toLowerCase().replace(/\s+/g, "");
  const withoutIndices = confirmedProblem.replace(/(?:^|\n)\s*\d+\s*[.)]\s+/g, " ");
  const candidates: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    const clean = raw.trim();
    const norm = clean.toLowerCase().replace(/\s+/g, "");
    if (!clean || seen.has(norm) || clean.length > 24) return;
    seen.add(norm);
    // Skip if already present in student work
    if (workJoined.includes(norm)) return;
    candidates.push(clean);
  };

  // Function evaluations like f(3), g(x)
  for (const m of withoutIndices.matchAll(/\b[fgh]\(\s*[a-zA-Z0-9-]+\s*\)/g)) {
    push(m[0]);
  }
  // Currency & decimal values like $115.50, 0.8
  for (const m of withoutIndices.matchAll(/\$\d+(?:\.\d{1,2})?|\b\d+\.\d+\b/g)) {
    push(m[0]);
  }
  // Whole numbers >= 2
  for (const m of withoutIndices.matchAll(/\b\d+\b/g)) {
    if (Number(m[0]) >= 2) push(m[0]);
  }
  // Single-letter variables used near math symbols
  for (const m of withoutIndices.matchAll(/(?:[=+\-*/^<>]|solve for |find )\s*([a-zA-Z])\b/gi)) {
    const letter = m[1];
    if (!/^[aAI]$/.test(letter)) push(letter);
  }

  return candidates.slice(0, 6);
}

const TOPIC_SKILL_RULES: [RegExp, number, string][] = [
  [/distribut|_dist(?:\b|_)/i, 0, "MC-DISTRIBUTION"],
  [/fraction|frac_add/i, 1, "MC-FRACTIONS"],
  [/negative|double[- ]?neg|integer|sign|_neg(?:\b|_)|_sign(?:\b|_)/i, 2, "MC-NEGATIVE-SIGNS"],
  [/order of op|pemdas|precedence/i, 3, "MC-ORDER-OF-OPS"],
  [/like term|combin/i, 5, "MC-LIKE-TERMS"],
  [/exponent|power|geometric|sequence|exponential/i, 6, "MC-EXPONENTS"],
  [/divid.*frac|reciprocal/i, 7, "MC-FRACTION-DIV"],
  [/decimal|place value/i, 8, "MC-DECIMALS"],
  [/percent/i, 9, "MC-PERCENT"],
  [/quadratic|binomial|square|factor/i, 10, "MC-QUADRATICS"],
  [/multiply.*frac/i, 11, "MC-FRACTION-MULT"],
  [/absolute/i, 12, "MC-ABSOLUTE-VALUE"],
  [/mean|average|stat/i, 13, "MC-STATISTICS"],
  [/ratio|proportion|rate/i, 14, "MC-RATIOS"],
  [/area|perimeter|triangle|geometry|rectangle|pythag/i, 15, "MC-GEOMETRY"],
  [/ineq_flip|equation|linear|solve|algebra|inverse|balance|alg_eq|alg_inv/i, 4, "MC-LINEAR-EQ"],
];

export function inferSkillFromTopic(topicOrId: string): { skill: number; id: string } {
  const input = (topicOrId || "").trim();
  for (const [re, skill, id] of TOPIC_SKILL_RULES) {
    if (re.test(input)) return { skill, id };
  }
  return { skill: 4, id: "MC-LINEAR-EQ" };
}
