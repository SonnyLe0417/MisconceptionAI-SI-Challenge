// Rebuild the local rehearsal walkthrough from the actual production UI.
// Use only the prepared samples and synthetic class. No student data or accounts.
import { chromium } from "playwright";
import { copyFileSync, mkdirSync, writeFileSync, mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const url = process.argv[2] || "http://localhost:3001";
const folder = mkdtempSync(join(tmpdir(), "mis-demo-"));
console.log(folder);
const browser = await chromium.launch();
const p = await browser.newPage({
  viewport: { width: 1440, height: 810 },
  reducedMotion: "reduce",
  locale:"en-US",
});
p.setDefaultTimeout(12000);
const scenes = [];
const errors=[];
p.on("pageerror", e=>errors.push(e.message));
const open=route=>p.goto(url+route,{waitUntil:"networkidle"});
const click=(name,scope=p)=>scope.getByRole("button",{name,exact:true}).click();
const two=n=>String(n).padStart(2,"0");
const time=s=>two(Math.floor(s/60))+":"+two(s%60);

async function shot(title, caption, selectors, {seconds=8,width=1100, paper=false}={}) {
  const frame = join(folder, two(scenes.length+1) + ".png");
  const number=two(scenes.length+1);
  const scale = await p.evaluate(
    async ({ title, caption, selectors, number, width, paper }) => {
      await document.fonts.ready;
      const view=document.createElement("div");
      view.id="film";
      view.style.cssText="position:fixed;inset:0;z-index:10000;background:#f4f5ee;display:grid;grid-template-rows:82px 568px 160px;color:#18392f";
      view.innerHTML=`
        <div style="background:white;display:flex;align-items:center;justify-content:space-between;padding:0 60px;border-bottom:1px solid #dce5db">
          <div style="font-size:29px;font-weight:700;letter-spacing:-1.2px;display:flex;gap:12px;align-items:center"></div>
          <div style="display:flex;align-items:center;gap:16px;font-size:23px;font-weight:550">
            <span style="font-variant-numeric:tabular-nums;color:#47735d"></span>
            <span style="width:1px;height:24px;background:#c5d4cd"></span>
            <span></span>
          </div>
        </div>
        <div style="display:flex;justify-content:center;align-items:center;overflow:hidden">
          <div style="position:relative;flex:none;display:flow-root"></div>
        </div>
        <div style="background:#1f4035;color:white;padding:24px 70px;display:flex;align-items:center;gap:32px;font-size:29px;line-height:1.35;letter-spacing:-.4px">
          <div style="flex:none;width:5px;border-radius:4px;height:72px;background:#a3d5b5"></div>
          <div></div>
        </div>`;
      const header=view.firstElementChild;
      header.firstElementChild.append(document.querySelector(".brand svg").cloneNode(true),"MisconceptionAI");
      header.lastElementChild.firstElementChild.textContent=number;
      header.lastElementChild.lastElementChild.textContent=title;
      const captionBox=view.lastElementChild.lastElementChild;
      captionBox.textContent=caption;
      const content=view.children[1].firstElementChild;
      content.style.width=width+"px";
      if(paper) content.className="card";
      for(const selector of selectors) {
        const el=document.querySelector(selector);
        if(!el) throw new Error("Missing screenshot region "+selector);
        const copy=el.cloneNode(true);
        copy.style.margin="8px 0";
        content.appendChild(copy);
      }
      document.body.appendChild(view);
      await document.fonts.ready;
      const factor=Math.min(1.45,530/content.offsetHeight,1320/content.offsetWidth);
      content.style.transform="scale("+factor+")";
      if(captionBox.offsetHeight>136 || content.scrollWidth>content.offsetWidth+3 ||
         factor<0.82 || !content.offsetHeight || content.querySelector(".katex-error"))
        throw Error("Check layout of "+title+" / "+factor);
      return factor;
    },
    { title,caption,selectors,number,width,paper },
  );
  await p.screenshot({path:frame,animations:"disabled"});
  await p.locator("#film").evaluate(el=>el.remove());
  console.log(number,scale.toFixed(2),title);
  scenes.push({title,caption,frame,seconds});
}

try {
  await open("/compare");
  await shot("A teacher’s dilemma",
    "Two students start with the same equation and give the same wrong answer. Would you give them the same hint?",
    [".paths"]);
  await p.getByText("See the steps").click();
  await p.getByText("Reveal diagnoses").click();
  await shot("Same answer, different causes",
    "The missing lines change the story. A drops a term while distributing. B divides correctly, then changes just one side.",
    [".paths"],{seconds:10});
  await open("/workspace?judge=1");
  await click("Step 2",p.locator(".first-guess"));
  await shot("Predict before checking",
    "Here the handwriting is a prepared sample. The learner can edit a misread line and predict where the work first changes.",
    [".split"],{seconds:9});
  await click("Check sample");
  await p.locator(".line.bad").waitFor();
  await shot("One step at a time",
    "The checker compares consecutive lines using exact arithmetic. It stops at the first broken step and sets later work aside.",
    [".split"],{seconds:9});
  await click("Hint 1 of 3");
  await click("Section b");
  await click("Check model");
  await shot("A question the student can explore",
    "The learner shades one part of the rectangle. Read the question below the model. What is true on both sides of that dividing line?",
    [".feedback-columns"],{paper:true,seconds:10});
  await click("Section c");
  await click("Check model");
  await click("Hint 2 of 3");
  await shot("A model for the idea",
    "The two regions share a height. The learner can return to the original equation and decide how the same idea applies.",
    [".feedback-columns"],{paper:true,seconds:9});
  await p.locator(".explain summary").click();
  await p.getByText(/independently picked the same pattern/).waitFor();
  await shot("Two kinds of evidence",
    "A rule matches the visible operation. A classifier trained on synthetic step pairs independently compares patterns. Its score measures similarity.",
    [".explain .modelNote",".safety"],{width:940,paper:true,seconds:11});
  await p.locator(".profile-menu > summary").click();
  await click("Español");
  await p.keyboard.press("Escape");
  await shot("Keep the thinking in view",
    "The same model, hints and selections carry over to Spanish. Learners can also use larger text, high contrast or just a keyboard.",
    [".feedback-columns"],{paper:true,seconds:9});
  await p.locator(".profile-menu > summary").click();
  await click("English");
  await p.keyboard.press("Escape");
  await p.getByLabel("Fix Step 2",{exact:true}).fill("2x+6=14");
  await click("Check fix");
  const practice=p.locator(".worksheet-follow-up");
  await practice.getByText("Try one more").waitFor();
  await shot("Move beyond the correction",
    "The learner writes and verifies a new intermediate step. A fresh problem tests whether the idea carries over to different numbers.",
    [".worksheet-follow-up"],{width:810,seconds:9});
  await practice.getByRole("textbox").fill("0");
  await click("Check answer",practice);
  await practice.getByText(/Try again/).waitFor();
  await click("Practice hint 1 of 3",practice);
  await shot("A retry is part of learning",
    "The first attempt updates a Bayesian skill estimate. A retry can help the learner without counting the same problem twice.",
    [".worksheet-follow-up"],{width:830,seconds:10});
  const prompt=await practice.locator("annotation").textContent();
  const factors=/^(\d+)\(x\+(\d+)\)=/.exec(prompt);
  assert.ok(factors);
  await practice.getByRole("textbox").fill(String(Number(factors[1])*Number(factors[2])));
  await click("Check answer",practice);
  await practice.getByText(/You applied the skill/).waitFor();
  await p.getByRole("link",{name:"Open class report"}).click();
  await p.locator(".sample-journey").waitFor();
  await shot("From an attempt to a teaching decision",
    "This synthetic class report shows a correction followed by success on a retry. The teacher can ask what changed and revisit it tomorrow.",
    [".sample-journey"],{width:980,seconds:10});
  await p.locator(".recharts-surface").first().waitFor();
  await p.waitForTimeout(1600);
  await shot("Patterns across the class",
    "The charts show which difficulties recur and when. This two-week class is entirely simulated. It illustrates a workflow.",
    [".split"],{width:await p.locator(".split").evaluate(el=>el.offsetWidth),seconds:9});
  await click("Create activity");
  await p.locator(".warmup article").first().waitFor();
  await shot("Five minutes tomorrow",
    "The two most frequent patterns become a board activity. Students can compare strategies and discuss the reasoning behind each step.",
    [".warmup"],{width:1010,seconds:10});
  await open("/workspace?judge=1");
  await click("Unclear cause");
  await click("Check sample");
  await p.getByText("Cause uncertain",{exact:true}).waitFor();
  await shot("Knowing when to step back",
    "A wrong step can be clear even when its cause is uncertain. The checker asks for an explanation and withholds a specific label.",
    [".worksheet-evidence",".feedback-cause",".feedback-question"],{paper:true,width:850,seconds:10});
  await open("/impact#validation");
  await p.locator(".scores").waitFor();
  const counts=await p.locator(".bench-stat strong").innerText();
  const benchmark=counts.replace(/\s*\/\s*/," of ");
  await shot("Measure the whole decision",
    `The checker matched ${benchmark} target steps and labels on fixed synthetic pairs. Unsupported work, earlier stops and unclear causes earn no credit.`,
    [".bench-summary",".bench-bar",".bench-filters"],{width:1040,paper:true,seconds:11});
  await p.getByRole("button",{name:/Stopped earlier/}).click();
  await shot("Look inside a missed case",
    "This test targeted the second line, but its opening equality was already false. Inspecting misses helps us improve both the checker and the tests.",
    [".bench-inspector"],{width:1000,seconds:11});
  await shot("What would prove it helps?",
    "A school-approved pilot could test independent corrections, teacher time and learning a week later. The classroom question is still open.",
    [".pilot"],{width:940,seconds:10});
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
const seconds=scenes.reduce((total,s)=>total+s.seconds,0);
assert.ok(seconds<=240);
const list=scenes.map(s=>"file '"+s.frame+"'\nduration "+s.seconds).join("\n")+"\nfile '"+scenes.at(-1).frame+"'\n";
writeFileSync(join(folder,"list.txt"),list);
let elapsed=0;
const transcript=scenes.map(s=>{
  const start=elapsed;
  elapsed+=s.seconds;
  return time(start)+"  "+s.title+"\n"+s.caption;
}).join("\n\n");
const video=join(folder,"walkthrough.mp4");
execFileSync(process.env.FFMPEG || "ffmpeg",[
  "-loglevel","error","-y","-f","concat","-safe","0","-i",join(folder,"list.txt"),
  "-vf","fps=12,format=yuv420p","-t",String(seconds),"-c:v","libx264","-preset","fast","-crf","17",
  "-movflags","+faststart",video,
]);
assert.ok(statSync(video).size<=300000000);
mkdirSync("public",{recursive:true});
copyFileSync(video,"public/walkthrough.mp4");
writeFileSync("public/walkthrough.txt",transcript+"\n");
console.log(`${scenes.length} scenes · ${time(seconds)} · ${statSync(video).size} bytes`);
