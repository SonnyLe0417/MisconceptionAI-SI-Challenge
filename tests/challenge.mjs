import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch();
const base = process.argv[2] || "http://localhost:3250";
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  await p.goto(
    pathToFileURL(process.cwd() + "/competition/workbook.html").href,
  );
  for (const field of await p.locator("textarea.story").all()) await field.fill("");
  await p.locator("textarea").first().fill("Test draft text.");
  assert.match(await p.locator("output").innerText(), /^3 words/);
  const video = p.locator("#videoLink");
  for (const invalid of ["file:///tmp/movie.mp4","javascript:alert(1)", "http://localhost:3000/movie.mp4","https://user:pass@example.org/movie"]) {
    await video.fill(invalid);
    assert.equal(await p.locator("#printLink").getAttribute("href"), null);
    assert.ok(await p.locator("#access").isDisabled());
  }
  const url="https://example.org/my-video?id=123&v=2";
  await video.fill(url);
  await p.locator("#access").check();
  await p.locator("#summary").fill("Text </textarea><script>window.injected=true</script>");
  const pending = p.waitForEvent("download");
  await p.locator("#save").click();
  const download = await pending;
  const path = (await download.path()) + ".html";
  await download.saveAs(path);
  await p.goto(pathToFileURL(path).href);
  assert.equal(
    await p.locator("textarea").first().inputValue(),
    "Test draft text.",
  );
  assert.equal(await p.evaluate(()=>window.injected),undefined);
  assert.equal(await video.inputValue(),url);
  assert.ok(await p.locator("#access").isChecked());
  await p.emulateMedia({ media: "print" });
  assert(await p.locator("#draft").isVisible());
  assert.equal(await p.locator("#printLink").getAttribute("href"),url);
  assert.ok(await p.locator("#printLink").isVisible());
  assert((await p.pdf()).byteLength > 5000);
  await p.emulateMedia({ media: "screen" });
  for(const field of await p.locator("textarea.story").all()) await field.fill("Test content for print verification.");
  await p.emulateMedia({media:"print"});
  assert.ok(await p.locator("#draft").isHidden());
  const pdf=await p.pdf({preferCSSPageSize:true});
  assert.ok(pdf.byteLength>5000 && pdf.byteLength<=30000000);
  await p.emulateMedia({media:"screen"});
  await p.locator("#pdfFile").setInputFiles({name:"sample.pdf",mimeType:"application/pdf",buffer:pdf});
  await p.getByText(/Within size limit/).waitFor();
  await video.fill("https://example.org/updated");
  assert.ok(!await p.locator("#access").isChecked());
  await p.goto(base + "/?judge=1");
  await p.getByText("Check sample").click();
  await p.locator(".explain summary").click();
  await p.getByText(/Matched a mathematical operation/).waitFor();
  await p.getByText(/Top similarity/).waitFor();
  await p.getByText(/independently picked the same pattern/).waitFor();
  await p.goto(base + "/teacher?judge=1");
  await p.getByText(/Your walkthrough added/).waitFor();
  await p.goto(base + "/impact#evidence");
  await p.locator(".scores").waitFor();
  await p.getByText("Run tests again").click();
  await p.getByText(/Run 2/).waitFor();
  await p.locator("#evidence summary").click();
  assert.equal(await p.locator("#evidence tbody tr").count(), 30);
  const deferred = Number((await p.locator("#evidence .modelNote").innerText()).match(/deferred on (\d+)/)?.[1]);
  assert.ok(Number.isInteger(deferred));
  assert.equal(await p.locator("#evidence tr.review").count(), deferred);
  const panel=p.locator("#validation");
  await panel.getByRole("button",{name:/Stopped earlier/}).click();
  await panel.getByText(/opening equality is already false/).waitFor();
  assert.equal(await panel.locator("[data-stop=true]>span").first().innerText(),"1");
  const before=await panel.locator(".bench-nav b").innerText();
  await panel.getByRole("button",{name:"Next case"}).click();
  assert.notEqual(await panel.locator(".bench-nav b").innerText(),before);
  await panel.getByRole("button",{name:/Cause unclear/}).click();
  await panel.getByText(/no single pattern/).waitFor();
  const downloading=p.waitForEvent("download");
  await panel.getByRole("button",{name:/Download results/}).click();
  const snapshot=JSON.parse(await readFile(await (await downloading).path(),"utf8"));
  assert.equal(snapshot.transitions.length,170);
  assert.equal(snapshot.groups.valid.matches,150);
  assert.deepEqual(new Set(snapshot.transitions.map(t=>t.id)),new Set(Object.values(snapshot.baseline.byOutcome).flat()));
  console.log("Workbook save, print, judge event and live evidence passed");
} finally {
  await browser.close();
}
