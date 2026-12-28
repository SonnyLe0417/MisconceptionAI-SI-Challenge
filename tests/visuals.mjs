import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3001";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  const errors = [];
  const requests = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/")) requests.push(path);
  });
  const click = (name, root = page) => root.getByRole("button", { name, exact: true }).click();
  const board = page.locator(".visual-hint");
  const feedback = board.locator(".visual-response");
  const check = async ok => {
    await click("Check model", board);
    assert.ok((await feedback.innerText()).length > 8);
    assert.equal(await feedback.getAttribute("data-matched"), String(ok));
  };
  async function layout() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  async function open(first, second) {
    await page.goto(base + "/workspace?judge=1");
    await page.getByRole("button", { name: "Check sample" }).waitFor();
    if (first) {
      await page.getByRole("textbox", { name: "Step 1", exact: true }).fill(first);
      await page.getByRole("textbox", { name: "Step 2", exact: true }).fill(second);
      await click("Remove step 3");
    }
    await click("Check sample");
    await page.getByRole("textbox", { name: "Fix Step 2", exact: true }).waitFor();
    assert.equal(await page.locator(".line.bad").count(), 1);
    await layout();
  }

  await open();
  const areas = board.locator(".area-grid button");
  const [left, right] = await Promise.all([areas.first().boundingBox(), areas.last().boundingBox()]);
  assert.ok(left.width > right.width && left.y === right.y && Math.abs(left.x + left.width - right.x) < 1);
  await board.getByRole("button", { name: "Section b" }).press("Space");
  await check(false);
  await click("Section c");
  await check(true);
  await click("Visual hint · Area model");
  await click("Visual hint · Area model");
  assert.equal(await areas.first().getAttribute("aria-pressed"), "true");
  await click("Reset model");
  assert.equal(await areas.first().getAttribute("aria-pressed"), "false");
  assert.equal(await page.getByLabel("Fix Step 2", { exact: true }).inputValue(), "");
  await page.getByLabel("Fix Step 2", { exact: true }).fill("2x+6=14");
  await click("Check fix");
  const practice = page.locator(".worksheet-follow-up");
  const seen = new Set();
  for (const [i, tier] of ["Guided", "Standard", "Challenge"].entries()) {
    await practice.getByText(`Practice ${i + 1} of 3 · ${tier}`, { exact: true }).waitFor();
    const prompt = await practice.locator("annotation").textContent();
    const match = /^(\d+)\(x\+(\d+)\)=/.exec(prompt);
    assert.ok(match && !seen.has(prompt));
    seen.add(prompt);
    const answer = practice.getByRole("textbox");
    if (!i) {
      await answer.fill("7/0");
      await click("Check answer", practice);
      await practice.getByText(/Enter a number/).waitFor();
      assert.equal(await practice.getByRole("meter").count(), 0);
    }
    await answer.fill(String(Number(match[1]) * Number(match[2])));
    await click("Check answer", practice);
    await practice.getByText(/You applied the skill/).waitFor();
    if (i < 2) await click("Try a new problem", practice);
    await layout();
  }
  await practice.getByText(/Three problems complete/).waitFor();
  assert.equal(await practice.getByRole("button", { name: "Try a new problem" }).count(), 0);
  await page.getByRole("link", { name: "See the teacher view" }).click();
  await page.getByText("Correct on the first try", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem("walkthrough.event"))),
    { skill: 0, resolved: true, transfer: "first" });

  await open("7/8+1/3", "8/11");
  const thirds = board.getByRole("group", { name: "Thirds" });
  const fourths = board.getByRole("group", { name: "Fourths" });
  for (let i=0; i<3; i++) await click("More divisions", thirds);
  await check(false);
  for (let i=0; i<2; i++) await click("More divisions", fourths);
  await check(true);
  await layout();
  for (const [first, second, wrong, right] of [
    ["7-(-4)+2", "7-4+2", "Left", "Right"],
    ["3+4*2", "7*2", "Add", "Multiply"],
    ["x+7=12", "x=12", "Left pan", "Right pan"],
    ["42.61+0.4", "42.65", "", "Left"],
  ]) {
    await open(first, second);
    if (wrong) {
      await click(wrong, board);
      await check(false);
    }
    await click(right, board);
    await check(true);
    await layout();
  }
  await open("2x+3", "5x");
  await click("5m", board);
  await check(false);
  await click("2m", board);
  await check(true);

  await open("2x+7=15", "12x-3=-54");
  await page.getByText("Cause uncertain", {exact:true}).waitFor();
  assert.equal(await board.count(), 0);
  assert.equal(await page.evaluate(() => sessionStorage.getItem("walkthrough.event")), null);
  await click("Edit transcription");
  await page.getByRole("textbox", { name: "Step 2", exact: true }).fill("2x=8");
  await click("Check sample");
  await page.getByText("The steps agree").waitFor();
  assert.equal(await page.locator(".line.bad").count(), 0);
  await click("Unclear cause");
  await click("Check sample");
  await page.getByText("Cause uncertain", {exact:true}).waitFor();
  await click("Valid work");
  await click("Check sample");
  await page.getByText("The steps agree").waitFor();
  assert.equal(await board.count(), 0);
  assert.deepEqual(errors, []);
  assert.deepEqual([...new Set(requests)].sort(), ["/api/diagnose", "/api/teacher/analytics", "/api/verify-step"]);
  console.log("Seven visual hints, guided practice, retries, transfer report and uncertain/valid cases passed.");
} finally {
  await browser.close();
}
