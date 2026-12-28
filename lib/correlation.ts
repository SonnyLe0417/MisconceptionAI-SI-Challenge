export type CorrelationStatus = "aligned" | "partially_aligned" | "unrelated";

export type CorrelationResult = {
  status: CorrelationStatus;
  reason: string;
  suggestedStartHint?: string;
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

  // Flatten lines that contain inline numbered questions like "1. Foo ... 2. Bar ..."
  const expanded: string[] = [];
  for (const line of cleaned) {
    const parts = line.split(/(?=(?:^|\s)\d+[.)]\s+(?=[A-Za-z]))/g).map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1) expanded.push(...parts);
    else expanded.push(line);
  }

  const questions: NumberedQuestion[] = [];
  let current: NumberedQuestion | null = null;

  for (const line of expanded) {
    const match = QUESTION_START_RE.exec(line);
    if (match) {
      const num = Number(match[1] ?? match[2]);
      const rest = match[3].trim();
      if (Number.isInteger(num) && num >= 1 && num <= 50 && rest.length >= 4) {
        if (current) questions.push(current);
        current = { number: num, text: `${num}. ${rest}` };
        continue;
      }
    }
    if (current) {
      current.text = `${current.text}\n${line}`;
    }
  }
  if (current) questions.push(current);

  const uniqueNums = new Set(questions.map((q) => q.number));
  return uniqueNums.size >= 2 ? questions : [];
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
  };
}
