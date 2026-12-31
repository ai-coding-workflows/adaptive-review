/**
 * Creates the page for the first-look test with the real overview pages. Throwaway helper, not part of the tool.
 *   node docs/ten-second-test/make_test.ts [--known owner/repository#1] practice/repository#1 unseen/repository#2 ...
 * The first pull request is the practice round. `--known` adds a last round for one the tester knows well (part A).
 * Only reads from GitHub. The page goes to out/test.html.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { loadPullRequest } from "../../src/github.ts";
import { createOverview, type Overview, type OverviewFile } from "../../src/overview.ts";
import { toPage } from "../../src/page.ts";
import { parseReference } from "../../src/reference.ts";
import type { Directory } from "../../src/tree.ts";
import { visible } from "../../src/visible.ts";
import { directoryRow, lookup, number, rowFiles } from "../../src/wording.ts";

type Weight = (d: Directory) => number;

/** Follows the subdirectory that holds at least half of the weight. */
function focus(d: Directory, weight: Weight): Directory {
  const heavy = d.directories.reduce<Directory | null>((best, x) => (best && weight(best) >= weight(x) ? best : x), null);
  return heavy && weight(d) && weight(heavy) >= 0.5 * weight(d) ? focus(heavy, weight) : d;
}

function answers(o: Overview): Record<string, string> {
  const files = lookup(o);
  const isSource = (f: OverviewFile) => f.content === "source" && f.state !== "deleted";
  const source: Weight = (d) => rowFiles(directoryRow("", d), files).filter(isSource).reduce((n, f) => n + f.additions + f.deletions, 0);
  const name = (d: Directory) => (d.path ? visible(d.path) : "no single directory");
  const all = focus(o.tree.main, (d) => d.sums.lines);
  const code = focus(o.tree.main, source);
  let main = `${name(all)}, or a directory above it (${number(all.sums.lines)} of ${number(o.tree.main.sums.lines)} lines)`;
  if (code !== all && source(code)) main += `. For source code: ${name(code)} (${number(source(code))} lines)`;
  const marked = o.requiredSpots.map((path) => `${visible(path)} (${files.get(path)!.rules.map((r) => r.name).join(", ")})`);
  return { Purpose: visible(o.pullRequest.title), "Main focus": main, Marked: marked.join("; ") || "nothing" };
}

const PAGE = String.raw`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>First-look test</title>
<style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui,sans-serif;max-width:1180px;margin:24px auto;padding:0 20px}
button{font:inherit;padding:10px 20px;border:0;border-radius:6px;background:#1d64b8;color:#fff;cursor:pointer}:focus-visible{outline:3px solid #f47230;outline-offset:2px}
iframe{display:block;box-sizing:border-box;width:100%;height:max(560px,calc(100vh - 130px));border:1px solid #8888;border-radius:8px}h1{font-size:24px}li{margin:10px 0}dt{font-weight:600}dd{margin:0 0 4px;overflow-wrap:anywhere}
textarea{display:block;width:100%;box-sizing:border-box;font:inherit;margin-top:6px}pre{white-space:pre-wrap;border:1px solid #8888;padding:12px}</style>
<main id="m"></main><script>
const rounds=DATA,m=document.getElementById("m"),unseen=rounds.filter(r=>r.kind==="unseen").length;let i=0;const notes=[];
const el=(t,s,...c)=>{const e=document.createElement(t);if(s)e.textContent=s;e.append(...c);return e};
const show=(...c)=>{m.replaceChildren(...c);scrollTo(0,0);(m.querySelector("textarea")||m.querySelector("button"))?.focus({preventScroll:true})};
const button=(s,f)=>{const b=el("button",s);b.onclick=f;return b};
const field=(q,ol)=>{const t=el("textarea");t.rows=2;ol.append(el("li","",el("label",q,t)));return()=>t.value.trim()||"(empty)"};
const frame=()=>{const f=el("iframe");f.title="Overview of the pull request";f.setAttribute("sandbox","allow-popups allow-popups-to-escape-sandbox");f.srcdoc=rounds[i].page.replace('<meta charset="utf-8">','<meta charset="utf-8"><base href="about:srcdoc">');return f};
const name=()=>({practice:"Practice round",unseen:"Pull request "+i+" of "+unseen,known:"The pull request you know"})[rounds[i].kind];
const next=()=>{i++;i<rounds.length?ready():done()},last=()=>i+1<rounds.length?"Next":"Finish";
const GUIDE=["Two gray headings separate the categories: source and tests, and docs, assets and generated files. Each row below them is a directory or file. Click a directory to look inside. A file name opens its diff on GitHub.","Bar: how many lines changed. Amber is in new files, blue in changed files, hatched gray in deleted files. An amber outline is a file that moved here, a dotted one the place it left. The heading says what a full bar stands for.","\"lines\" adds up added and deleted lines. The columns with symbols count the files in a directory: + new, Δ changed, → moved here, − deleted, ↗ moved away. Point at a symbol to read its meaning. For a single file, the color of the bar says it.","\"1 to read\": a fixed rule marks a file for line-by-line reading. Click it to see which one and why, and click again to close it. If no rule matched, the page says so.","Moved files appear at both places. Point at one to highlight the other, or click \"moved from\" to go there.","\"5 unchanged\": click it to show what else the project has in this directory.","\"Order\": sort all rows by size, or like the file tree you know.","\"Description by …\": the text from the pull request."];
const INTRO={practice:"Take as long as you like to learn how the overview works.",unseen:"Look at the overview until you know the purpose, the main focus and whether something is marked for reading. You may open directories and the description. Then press the button above it. Take the time you need.",known:"Before you go on, recall what this pull request is mainly about and which files a reviewer has to read. Then check whether the overview shows it."};
function ready(){show(el("h1",name()),...(rounds[i].kind==="known"?[el("p",rounds[i].ref)]:[]),el("p",INTRO[rounds[i].kind]),button("Show the overview",look))}
function look(){const k=rounds[i].kind,f=frame(),b=button(k==="unseen"?"I know enough":"Continue",()=>{k==="known"?judge():ask()});show(...(k==="practice"?[el("h1","How to read it"),el("ul","",...GUIDE.map(t=>el("li",t)))]:[]),b,el("p","",f))}
function judge(){const ol=el("ol"),a=field("Does the overview show the right main focus?",ol),b=field("Is something important missing or misleading?",ol);show(el("h1",name()),ol,button(last(),()=>{notes.push("Known: "+rounds[i].ref+"\nMain focus right: "+a()+"\nMissing or misleading: "+b());next()}))}
function ask(){const ol=el("ol"),get={Purpose:field("What is the purpose of this pull request?",ol),"Main focus":field("Where is its main focus?",ol),Marked:field("Was something marked for line-by-line reading? If so, in which area? You do not need file names.",ol)};
show(el("h1",name()+": questions"),ol,button("Compare",()=>compare(Object.fromEntries(Object.entries(get).map(([k,g])=>[k,g()])))))}
function compare(mine){const r=rounds[i],dl=el("dl"),ol=el("ol");for(const[k,v]of Object.entries(r.answers))dl.append(el("dt",k),el("dd","You: "+mine[k]),el("dd","Expected: "+v));
const a=el("a","Open "+r.ref+" on GitHub");a.href="https://github.com/"+r.ref.replace("#","/pull/");a.target="_blank";a.rel="noreferrer";
const misled=field("Look at the pull request itself. Did the overview mislead you, or was something hard to understand?",ol);
show(el("h1",name()+": comparison"),dl,el("p","",a),ol,button(last(),()=>{notes.push(name()+": "+r.ref+"\n"+Object.entries(mine).map(([k,v])=>k+": "+v).join("\n")+"\nMisleading or unclear: "+misled());next()}),el("p","",frame()));scrollTo(0,0)}
function done(){const text=notes.join("\n\n"),pre=el("pre",text),b=button("Copy",async()=>{try{await navigator.clipboard.writeText(text);b.textContent="Copied"}catch{getSelection().selectAllChildren(pre);b.textContent="Selected, now press Ctrl+C"}});show(el("h1","Your answers"),el("p","Copy them before you close this page, because they are not saved. Then paste them into the chat."),b,pre)}
ready()</script></html>`;

const { values, positionals } = parseArgs({ allowPositionals: true, options: { known: { type: "string" } } });
if (!positionals.length) throw new Error("Name at least one pull request, for example owner/repository#184");
const list = positionals.map((ref, n) => ({ ref, kind: n ? "unseen" : "practice" }));
if (values.known) list.push({ ref: values.known, kind: "known" });
const rounds = await Promise.all(
  list.map(async (r) => {
    const overview = createOverview(await loadPullRequest(parseReference(`github:${r.ref}`)));
    return { ...r, answers: answers(overview), page: toPage(overview) };
  }),
);
const out = new URL("out/", import.meta.url);
mkdirSync(out, { recursive: true });
const file = new URL("test.html", out);
// A function, because the data may contain characters with a special meaning in replacements.
writeFileSync(file, PAGE.replace("DATA", () => JSON.stringify(rounds).replaceAll("<", "\\u003c")));
console.log("Test page:", file.pathname);
