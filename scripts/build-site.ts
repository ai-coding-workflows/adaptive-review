/**
 * Creates the website with example overviews in `site/`:
 *   npm run site
 * Loads the pull requests from GitHub, so it needs `gh` like the tool itself.
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { escape } from "../src/description.ts";
import { loadPullRequest } from "../src/github.ts";
import { createOverview, type Overview } from "../src/overview.ts";
import { toPage } from "../src/page.ts";
import { THEME_STYLE, THEME_SWITCH } from "../src/style.ts";
import { parseReference } from "../src/reference.ts";
import { visible } from "../src/visible.ts";
import { count, number, parts } from "../src/wording.ts";

export interface Example {
  /** Name of the page without its ending. */
  name: string;
  /** What this example shows best. */
  note: string;
  overview: Overview;
}

const EXAMPLES = [
  { name: "deno-37096", reference: "github:denoland/deno#37096", note: "Looks huge, but almost everything is in deleted files. What remains to be read is small." },
  { name: "n8n-48141", reference: "github:n8n-io/n8n#48141", note: "Sixteen files moved to another directory. Both places are in the tree and lead to each other." },
  { name: "excalidraw-12849", reference: "github:excalidraw/excalidraw#12849", note: "A feature across many files. The tree shows where the work is, and that no built-in rule matched." },
  { name: "excalidraw-12832", reference: "github:excalidraw/excalidraw#12832", note: "Copies a library into a new package. New files look different from edits to existing code." },
];

const REPOSITORY = "https://github.com/ai-coding-workflows/adaptive-review";
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
/** In the order of `parts`. */
const PART_CLASSES = ["source", "tests", "deleted", "other"];

const STYLE = `
:root{color-scheme:light dark;--page:light-dark(#fff,#15171a);--text:light-dark(#191919,#e8e8e8);--soft:light-dark(#5f5f5f,#a9adb3);--line:light-dark(#e3e3e3,#33363b);--band:light-dark(#f1f3f5,#23262b);
--link:light-dark(#1f5fc4,#8ab6ff);--read:light-dark(#b3123c,#ff8ba3);--source:light-dark(#2a6fdb,#4a8cf0);--tests:light-dark(#a9c8f5,#2f4d7d);--gone:light-dark(#8a8a8a,#9a9a9a);--other:light-dark(#d5d8dc,#454a52)}
body{font:16px/1.55 system-ui,sans-serif;color:var(--text);background:var(--page);max-width:820px;margin:48px auto;padding:0 20px}
h1{font-size:30px;line-height:1.2;margin:0 0 12px}h2{font-size:20px;margin:44px 0 8px}h3{font-size:17px;line-height:1.35;margin:0;overflow-wrap:anywhere}p{margin:8px 0}
a{color:var(--link);text-underline-offset:3px}a:focus-visible{outline:2px solid var(--link);outline-offset:3px}
.lead{font-size:18px}.soft{color:var(--soft);font-size:14px}
ul{list-style:none;margin:0;padding:0}li{border-top:1px solid var(--line);padding:20px 0}
.bar{display:flex;gap:2px;height:14px;margin:12px 0 6px}.bar i{min-width:3px;border-radius:2px}
.numbers{display:flex;flex-wrap:wrap;gap:2px 18px;font-size:14px;color:var(--soft)}.numbers i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}.numbers b{color:var(--read)}
.source{background:var(--source)}.tests{background:var(--tests)}.other{background:var(--other)}.deleted{background:repeating-linear-gradient(135deg,var(--gone) 0 2px,var(--line) 2px 5px)}
pre{background:var(--band);padding:12px 14px;border-radius:6px;overflow-x:auto;font:14px/1.5 ui-monospace,monospace}code{font-family:ui-monospace,monospace;font-size:.92em}
@media(forced-colors:active){.bar i,.numbers i{forced-color-adjust:none}}
`;

function item({ name, note, overview }: Example): string {
  const { pullRequest, totals, requiredSpots } = overview;
  const shares = parts(overview).map(([label, lines], n) => ({ label, lines, className: PART_CLASSES[n]! })).filter((p) => p.lines);
  return `<li>
<h3><a href="${name}.html">${escape(visible(pullRequest.title))}</a></h3>
<p class="soft">${escape(pullRequest.reference)}: ${number(totals.lines)} changed lines in ${count(totals.files, "file")}</p>
<div class="bar" aria-hidden="true">${shares.map((p) => `<i class="${p.className}" style="flex:${p.lines}"></i>`).join("")}</div>
<div class="numbers">${shares.map((p) => `<span><i class="${p.className}" aria-hidden="true"></i>${number(p.lines)} ${p.label}</span>`).join("")}${requiredSpots.length ? `<b>${count(requiredSpots.length, "file")} to read line by line</b>` : ""}</div>
<p>${escape(note)}</p>
</li>`;
}

export const startPage = (examples: Example[], date: string): string => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark">
<meta name="description" content="Shows what a GitHub pull request consists of before you read its lines.">
<title>Adaptive Review</title>
<style>${STYLE}${THEME_STYLE}</style>
<main>
${THEME_SWITCH}
<h1>Adaptive Review</h1>
<p class="lead">Shows what a GitHub pull request consists of before you read its lines: how large it is, where it concentrates, what is new, changed, moved or deleted, and which files need to be read line by line.</p>
<p>It works with fixed rules and without AI. <a href="${REPOSITORY}">Source and documentation on GitHub</a></p>
<p>This is a small research project in an early version. Feedback is welcome: <a href="${REPOSITORY}/issues">open an issue</a> and say what helped or misled you.</p>
<h2>Examples</h2>
<p>Real pull requests from public projects. Each page is exactly what the command creates.</p>
<ul>
${examples.map(item).join("\n")}
</ul>
<h2>Try it with your own pull request</h2>
<p>You need <a href="https://nodejs.org">Node.js</a> 24 or newer and the <a href="https://cli.github.com">GitHub command-line tool</a>, signed in with <code>gh auth login</code>.</p>
<pre tabindex="0"><code>npx adaptive-review https://github.com/owner/repository/pull/184</code></pre>
<p>The overview opens in your browser. The tool only reads from GitHub, never runs code from the pull request and sends nothing anywhere else.</p>
<p>A project can <a href="${REPOSITORY}#rules">describe its own areas and critical paths</a> in a rules file.</p>
<p class="soft">Examples created on ${escape(date)}. Titles and descriptions belong to the authors of the pull requests. The projects shown are not affiliated with Adaptive Review.</p>
</main>
</html>
`;

if (import.meta.main) {
  const examples: Example[] = [];
  for (const { name, reference, note } of EXAMPLES) examples.push({ name, note, overview: createOverview(await loadPullRequest(parseReference(reference))) });
  const target = new URL("../site/", import.meta.url);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target);
  for (const { name, overview } of examples) writeFileSync(new URL(`${name}.html`, target), toPage(overview));
  writeFileSync(new URL("index.html", target), startPage(examples, new Date().toISOString().slice(0, 10)));
  // The address in `$id` of the schema. Rules files name it, so it must not change.
  copyFileSync(new URL("../schema/rules.schema.json", import.meta.url), new URL("rules.schema.json", target));
  console.log(target.pathname);
}
