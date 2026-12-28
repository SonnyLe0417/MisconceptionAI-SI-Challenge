import {chromium} from "playwright";
import assert from "node:assert/strict";

const browser=await chromium.launch();
const base=process.argv[2]||"http://localhost:3000";
try {
  const p=await browser.newPage({viewport:{width:360,height:812},reducedMotion:"reduce"});
  p.setDefaultTimeout(10000);
  const errors=[],events=[];
  p.on("pageerror",err=>errors.push(err.message));
  p.on("request",req=>{
    if(/\/api\/(diagnose|verify-step|worksheets)$/.test(req.url()))events.push(req.postDataJSON());
  });
  const button=(name,scope=p)=>scope.getByRole("button",{name,exact:true});
  const click=(name,scope)=>button(name,scope).click();
  await p.goto(base,{waitUntil:"networkidle"});
  await p.locator(".spot-choices").waitFor();
  await click("2x",p.locator(".spot-choices"));
  assert.equal(await p.locator(".landing-hint").getAttribute("data-found"),"false");
  await click("3",p.locator(".spot-choices"));
  assert.equal(await p.locator(".landing-hint").getAttribute("data-found"),"true");
  await click("Reset example");
  await p.getByRole("link",{name:"Try the worksheet checker"}).click();
  await p.waitForLoadState("networkidle");
  await click("Browse all 17 topics");
  const dialog=p.getByRole("dialog",{name:"Practice by topic"});
  await dialog.waitFor();
  assert.equal(await dialog.locator(".topic-options button").count(),17);
  await dialog.getByRole("searchbox").fill("perimetro");
  assert.equal(await dialog.locator(".topic-options button").count(),1);
  await p.keyboard.press("Escape");
  assert.ok(await button("Browse all 17 topics").evaluate(el=>el===document.activeElement));
  const board=p.locator(".visual-hint");
  const check=async matched=>{
    await click("Check model",board);
    const response=board.locator(".visual-response");
    assert.equal(await response.getAttribute("data-matched"),String(matched));
    assert.ok((await response.innerText()).length>5);
  };
  const open=async title=>{
    await click(!events.length ? "Browse all 17 topics" : "Choose another topic");
    await click(title,dialog);
    await click("Step 2",p.locator(".first-guess"));
    await click("Check steps");
    await board.waitFor();
    await p.locator(".first-guess[role=status]").waitFor();
    assert.equal(await p.locator(".line.bad").count(),1);
  };
  const run=async names=>{for(const name of names) await click(name,board);};
  for(const [topic,wrong,right] of [
    ["Powers with one base",["Repeat a chain"],["Join the chains"]],
    ["Dividing by a fraction",["Add a piece"],["Add a piece"]],
    ["Percentages",["Shade row"],Array(3).fill("Shade row")],
    ["Squaring a sum",["Row r column r","Row s column s"],["Row s column r","Row r column s"]],
    ["Multiplying fractions",["Row 2 column 2"],["Row 1 column 2"]],
    ["Absolute value",["1"],["3"]],
    ["The mean",["Stack 1, 6 tiles","Stack 2, 1 tiles"],["Stack 1, 5 tiles","Stack 2, 2 tiles","Stack 1, 4 tiles","Stack 3, 2 tiles"]],
    ["Equivalent ratios",["+ k"],["× k"]],
    ["Area and perimeter",["Shade tiles"],["Trace edge"]],
    ["Mental arithmetic",["+ p"],["− p"]],
  ]) {
    await open(topic);
    await run(wrong);
    await check(false);
    await run(right);
    await check(true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),topic);
    assert.equal(await p.locator('input[placeholder^="Fix Step"]').inputValue(),"");
    if(process.env.TOPIC_SHOTS) await board.screenshot({path:process.env.TOPIC_SHOTS+"/"+topic+".png"});
  }
  await open("Percentages");
  await p.getByLabel("Fix Step 2",{exact:true}).fill("15/100*80");
  await click("Check fix");
  await p.getByText(/Practice 1 of 3/).waitFor();
  assert.ok(events.length>=12 && events.every(body=>body.classCode==="DEMO"));
  assert.deepEqual(errors,[]);
  console.log("Landing example, bilingual topic search, predictions, ten more visual models and correction passed");
} finally {
  await browser.close();
}
