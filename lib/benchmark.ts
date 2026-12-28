// Fixed synthetic regression fixtures. Only import this module on the server.
// Run the entire worksheet path, including notation support and early stops.
import pairs from "../tests/fixtures/rc-fixes-holdout.json";
import worksheets from "../output/rc-audit/math-frozen.json";
import { checkWorksheetProblem } from "./worksheet-check";
import type { WorksheetResult } from "./worksheet";

function check(work: string[]) {
  return checkWorksheetProblem({
    label: "", kind: "single",
    lines: work.map(math => ({ math, unreadable: false })),
  });
}

export type Outcome = "matched" | "outside" | "earlier" | "uncertain" | "different" | "missed";

function outcome(result: WorksheetResult, expected: number): Outcome {
  if (result.status === "outside" || result.status === "review") return "outside";
  if (result.status === "correct") return "missed";
  if (result.index === 0) return "earlier";
  if (result.diagnosis.certainty === "uncertain") return "uncertain";
  return result.diagnosis.skill === expected ? "matched" : "different";
}

export function runBenchmark() {
  const transitions = pairs.map(({id, before, after, category}) => {
    const result = check([before, after]);
    return {
      id, before, after, expected: category,
      outcome: outcome(result, category),
      index: result.status === "mistake" ? result.index : null,
      detected: result.status === "mistake" && result.diagnosis.certainty === "supported" ? result.diagnosis.skill : null,
    };
  });
  const groups = {
    valid: {total: 0, matches: 0},
    error: {total: 0, matches: 0},
    unsupported: {total: 0, matches: 0},
  };
  for (const { work, expected } of worksheets) {
    const result = check(work);
    const actual = result.status === "mistake" ? result.index :
      result.status === "correct" ? "valid" : result.status === "outside" ? "invalid" : "review";
    const group = groups[expected === "valid" ? "valid" : expected === "invalid" ? "unsupported" : "error"];
    group.total++;
    if (actual === expected) group.matches++;
  }
  return {transitions, groups};
}
export type BenchmarkReport = ReturnType<typeof runBenchmark>;
