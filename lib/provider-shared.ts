import { namedOperation, proportion } from "./notation";
import { stepReader } from "./steps";

function looksIncompleteExpression(s: string): boolean {
  let parenDepth = 0;
  let braceDepth = 0;
  let pipeCount = 0;
  for (const ch of s) {
    if (ch === "(") parenDepth++;
    else if (ch === ")") parenDepth--;
    else if (ch === "{") braceDepth++;
    else if (ch === "}") braceDepth--;
    else if (ch === "|") pipeCount++;
    if (parenDepth < 0 || braceDepth < 0) return false;
  }
  if (parenDepth !== 0 || braceDepth !== 0 || pipeCount % 2 !== 0) return true;
  return /[+\-−*×/÷^=(,√]$/.test(s);
}

export function looksOutsideExactMath(lines: string[]): boolean {
  const nonEmpty: string[] = [];
  for (const raw of lines) {
    const s = raw.trim();
    if (!s) continue;
    nonEmpty.push(s);
    if (namedOperation(s) || proportion(s)) continue;
    if (s.length > 200 || /[\r\n]/.test(s)) return true;
    if (/[<>≤≥≠≈∞∫∑∏∂±∠°$?']|->|=>/.test(s)) return true;
    if (
      /\b(?:sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|log|ln|lim|det|domain|range|sequence|piecewise|common ratio|figure|explicit|recursive|derivative|integral|matrix|probability|variance|theorem|proof|graph|continuous|discrete|vertex|parabola|quadratic|polynomial|hypotenuse|triangle|circle|radius|diameter|volume|surface area|percent increase|slope|intercept|asymptote)\b/i.test(
        s,
      )
    ) {
      return true;
    }
    if (/\b[a-z]\s*\(\s*[^)]*\)\s*=/i.test(s)) return true;
    const words = s.match(/[a-zA-Z]{2,}/g) ?? [];
    if (words.length >= 2) return true;
    if (
      words.length === 1 &&
      !/^(?:of|de|pi)$/i.test(words[0]) &&
      !/[=+\-*/^×÷−()]/.test(s)
    ) {
      return true;
    }
  }
  if (nonEmpty.length > 0 && !nonEmpty.some(looksIncompleteExpression)) {
    try {
      const read = stepReader();
      for (const line of nonEmpty) read(line);
    } catch {
      return true;
    }
  }
  return false;
}
