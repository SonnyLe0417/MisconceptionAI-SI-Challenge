import test from "node:test";
import { strict as assert } from "node:assert";
import { checkWorksheetCorrection, checkWorksheetProblem } from "../lib/worksheet-check";
import { previewMath } from "../lib/expression";
import { runBenchmark } from "../lib/benchmark";
import { worksheetExercise } from "../lib/worksheet-practice";
import { equivalent } from "../lib/math";
import { DemoProvider } from "../lib/provider";
import baseline from "./fixtures/worksheet-baseline.json";

const problem = (...lines: string[]) => ({
  label: "", kind:"single" as const, lines:lines.map(math=>({math,unreadable:false})),
});

test("named operations keep their notation, verify exact steps and support independent practice", async ()=>{
  const provider = new DemoProvider();
  for (const [first, next, repair, category] of [
    ["4.5% of 80", "4.5*80", "4.5/100*80", 9],
    ["6% × 640", "3840", "38.4", 9],
    ["14% de 26", "14*26", "0.14*26", 9],
    ["average(3,4,9)", "3+4+9", "(3+4+9)/3", 13],
    ["media(-3,7,10)", "(-3+7+10)/2", "14/3", 13],
    ["6:7=18:z", "z=19", "6z=7*18", 14],
    ["8/10=16/x", "x=18", "x=20", 14],
    ["perimeter of a 5 by 6 rectangle", "30", "2*(5+6)", 15],
    ["área de un rectángulo de 2 por 3", "10", "2*3", 15],
    ["area of a 2.5 by 5 rectangle", "15", "12.5", 15],
  ] as const) {
    const item = problem(first, next);
    const finding = checkWorksheetProblem(item);
    assert.equal(finding.status,"mistake",first);
    if (finding.status !== "mistake") continue;
    assert.equal(finding.index,1);
    assert.deepEqual(finding.diagnosis, {certainty:"supported", skill:category});
    assert.equal(finding.evidence.original, first);
    assert.ok(previewMath(first));
    assert.equal((await provider.inspect([first,next])).skill, category);
    assert.equal(checkWorksheetCorrection(item,first).valid,false);
    assert.equal(checkWorksheetCorrection(item,repair).valid,true,first);
    assert.equal(checkWorksheetProblem(problem(first,repair)).status,"correct");
    assert.ok(worksheetExercise(finding,0.35,0));
  }
  assert.equal(previewMath("18% of 70"), "18\\%\\times 70");
  assert.equal(previewMath("mean(3,7)"), "\\operatorname{mean}(3,7)");
  assert.equal(previewMath("6:2=9:q"),"6:2=9:q");
  assert.ok(equivalent("7/3=21/t","t=9"));
  assert.ok(equivalent("3.5%","7/200"));
});

test("unsupported context stays outside the exact checker and weak evidence defers",()=>{
  for(const first of ["0/4=3/t","1/0=3/t","5/3=9/(t+1)","9:2=5/z","mean(2,)","mean(4, 3u)","-10% of 5","area of a 0 by 3 rectangle","perimeter of a -1 by 4 rectangle"]) {
    assert.equal(checkWorksheetProblem(problem(first,"10")).status,"outside", first);
  }
  const guess = checkWorksheetProblem(problem("5:7=10:n","n=99"));
  assert.equal(guess.status,"mistake");
  if (guess.status === "mistake") assert.equal(guess.diagnosis.certainty,"uncertain");
  assert.equal(checkWorksheetProblem(problem("mean(0,0)","0")).status,"correct");
  assert.equal(checkWorksheetProblem(problem("area of a 4 by 4 rectangle","16")).status,"correct");
});

test("fixed regression report scores only the intended line and the intended label",()=>{
  const {transitions, groups}=runBenchmark();
  assert.deepEqual(Object.values(groups).map(g=>[g.matches,g.total]),[[150,150],[60,60],[90,90]]);
  const ids = Object.values(baseline.byOutcome).flat();
  assert.equal(new Set(ids).size,170);
  assert.deepEqual(transitions.map(row=>row.id).sort(),ids.sort());
  const matched=transitions.filter(row=>row.outcome==="matched");
  assert.ok(matched.length >= 135);
  assert.ok(matched.every(row=>row.index===1 && row.detected===row.expected));
  for(const id of baseline.byOutcome.matched) assert.ok(matched.some(row=>row.id===id),id);
  assert.equal(transitions.filter(row=>row.outcome==="earlier").length,10);
  assert.equal(transitions.filter(row=>row.outcome==="different" || row.outcome==="missed").length,0);
});
