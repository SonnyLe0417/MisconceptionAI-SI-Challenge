import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 810 } });
  page.setDefaultTimeout(10000);
  const base = process.argv[2] || "http://127.0.0.1:3427";
  const go = path => page.goto(base + path, { waitUntil: "networkidle" });
  const button = name => page.getByRole("button", { name, exact: true });
  await page.route("**/api/learn**", route => route.fulfill({
    json: { configured: true, registration: true, signedIn: false, profile: null },
  }));
  await go("/");
  const tabs = page.getByRole("tab");
  await tabs.first().press("ArrowRight");
  assert.ok(await tabs.nth(1).evaluate(el => el === document.activeElement && el.getAttribute("aria-selected") === "true"));
  await tabs.nth(1).press("Home");
  assert.equal(await tabs.first().getAttribute("tabindex"), "0");
  console.log("Example keyboard navigation passed");

  await go("/workspace");
  await button("Whiteboard").click();
  const canvas = page.locator("canvas:visible");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const pixels = () => canvas.evaluate(el => el.toDataURL());
  const blank = await pixels();
  await page.mouse.move(box.x + 50, box.y + 50);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 100, { steps: 10 });
  await page.mouse.up();
  const drawn = await pixels();
  assert.ok(blank !== drawn);
  await button("Upload").click();
  await button("Whiteboard").click();
  assert.ok(await pixels() === drawn);
  assert.ok(await button("Scan work").isEnabled());
  await button("Undo").click();
  assert.ok(await pixels() === blank);
  console.log("Drawing, mode change and undo passed");

  for (const path of ["/library", "/profile"]) {
    await go(path);
    await page.getByRole("link", { name: /^Sign in (as a student|to edit)/ }).click();
    await page.locator('input[type="email"]').waitFor();
    assert.equal(new URL(page.url()).searchParams.get("next"), path);
  }
  await go("/classroom?authError=provider");
  const error = page.getByText(/Google sign-in was cancelled/);
  await error.waitFor();
  await page.getByText(/Forgot password/).click();
  await error.waitFor({ state: "hidden" });
  console.log("Account destinations and recovery passed");

  await go("/review");
  for (let n = 0; n < 6; n++) {
    await page.locator(".blindWork button").last().click();
    await button("Compare decisions").click();
    await button(n === 5 ? "View summary" : "Next case").click();
  }
  const summaries = page.locator("details.card summary");
  assert.equal(await summaries.filter({ hasText: "Incorrect" }).count(), 5);
  assert.equal(await summaries.filter({ hasText: "Expected" }).count(), 6);
  console.log("Review summary passed");
} finally {
  await browser.close();
}
