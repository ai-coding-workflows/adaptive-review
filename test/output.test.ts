import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { safeHtml } from "../src/description.ts";
import { toJson } from "../src/json.ts";
import { createOverview, type Overview } from "../src/overview.ts";
import { toPage } from "../src/page.ts";
import { toText } from "../src/text.ts";
import { visible } from "../src/visible.ts";
import { bytes } from "../src/wording.ts";
import { blob, changed, exampleOverview, folder, pullRequest } from "./helpers.ts";

const EXAMPLES = ["deno-37096", "excalidraw-12849", "excalidraw-12832", "n8n-48141"];
const HOSTILE = `<script>alert(1)</script>"'&\u202Egpj.exe\u001b[31m`;

/** Every link within the page has a target, and no id is used twice. */
function checkLinks(page: string): void {
  const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  for (const [, target] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target!), `missing #${target}`);
}

/** The part of the page that belongs to a row, up to its end. */
const rowOf = (page: string, name: string): string => page.split("\n").join("").split('class="row').find((r) => r.includes(`<span>${name}`)) ?? "";

test("makes deceptive characters visible", () => {
  assert.equal(visible("a\u202Eb\u0000c\u200Bd\ne"), "a\\u{202e}b\\u{0}c\\u{200b}d\\u{a}e");
  assert.equal(visible("Grüße 日本 👨‍💻"), "Grüße 日本 👨‍💻");
  assert.equal(visible("a\u200Db"), "a\\u{200d}b");
});

test("chooses a fitting unit", () => {
  assert.deepEqual([0, 1, 999, 1000, 9_940, 9_960, 999_499, 999_600, 37_156_195, 2.5e9].map(bytes), ["0 bytes", "1 byte", "999 bytes", "1.0 KB", "9.9 KB", "10 KB", "999 KB", "1.0 MB", "37 MB", "2.5 GB"]);
});

test("JSON is one document with every file and a version", async () => {
  for (const name of EXAMPLES.slice(0, 2)) {
    const overview = await exampleOverview(name);
    const parsed = JSON.parse(toJson(overview)) as Overview;
    assert.equal(parsed.formatVersion, 1);
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(overview)));
  }
  const text = toJson(createOverview(pullRequest([changed("a.ts")], { title: HOSTILE, description: "<!-- x -->\r\n\u{E0001}" })));
  assert.ok(!/[\u001b\p{Cf}]/u.test(text));
  assert.deepEqual([(JSON.parse(text) as Overview).pullRequest.title, (JSON.parse(text) as Overview).pullRequest.description], [HOSTILE, "<!-- x -->\r\n\u{E0001}"]);
});

test("text matches the reviewed output and fits into 80 columns", async () => {
  for (const name of EXAMPLES) {
    const text = toText(await exampleOverview(name));
    const file = new URL(`data/${name}.txt`, import.meta.url);
    if (process.env.UPDATE) writeFileSync(file, text);
    assert.equal(text, readFileSync(file, "utf8"));
    for (const line of text.split("\n")) assert.ok(line.length <= 80 || !line.trim().includes(" "), line);
  }
});

test("the page has the essentials in order", async () => {
  const page = toPage(await exampleOverview("deno-37096"));
  const order = ["<h1>feat(publish)", "at commit 4d34e3aaf0", "Description by ", "<b>11,428</b> changed lines in <b>102 files</b>", "<dt>source</dt><dd>535</dd>", "</b> 14 new files (5 % of the lines)", "</b> 70 changed files", "</b> 18 deleted files", "<h2>Source and tests</h2>", "<span>cli/", "<h2>Docs, assets, generated</h2> <small>2 generated</small>", "Read these line by line"];
  const places = order.map((text) => page.indexOf(text));
  assert.ok(places.every((p, n) => p > (places[n - 1] ?? 0)), JSON.stringify(places));
  assert.equal(page.match(/class="spot /g)?.length, 3);
  assert.equal(page.match(/class="row file[ "]/g)?.length, 102);
  assert.match(rowOf(page, "tests/"), /<small>tests<\/small>/);
  assert.match(rowOf(page, "tools/"), /17 deleted/);
  assert.match(page, /files#diff-a2c0504f1bc4ee7ab77f4077d5b38c0981baf3cb0fe020223f122cc2e2f3c788/);
  assert.match(page, /default-src 'none'/);
});

test("all links in the examples lead somewhere, without scripts or requests", async () => {
  for (const name of EXAMPLES) {
    const page = toPage(await exampleOverview(name));
    checkLinks(page);
    assert.doesNotMatch(page, /<script|<img|<link|\ssrc=|@import|url\(|\son\w+=/);
  }
});

test("new code, states and neighbors on the page", async () => {
  const page = toPage(await exampleOverview("excalidraw-12832"));
  assert.match(page, /33 new files \(96 % of the lines\).*29 changed files/);
  const sloppy = rowOf(page, "sloppy/");
  assert.match(sloppy, /28 new/);
  assert.match(sloppy, /<i class="new"[^>]*><\/i><\/span>/);
  assert.match(page, /<a href="https:\/\/github\.com\/excalidraw\/excalidraw\/tree\/[0-9a-f]{40}\/packages\/fractional-indexing"[^>]*>fractional-indexing\/<\/a>/);
});

test("moved files appear at both places, and each leads to the other", async () => {
  const page = toPage(await exampleOverview("n8n-48141"));
  assert.equal(page.match(/class="row file gone /g)?.length, 16);
  for (const [, n] of page.matchAll(/ id="a-(\d+)"/g)) {
    assert.ok(page.includes(`<a href="#a-${n}">moved from `) && page.includes(`<a href="#f-${n}">moved to `));
    assert.ok(page.includes(`body:has(.p${n}:hover)`));
  }
  const old = rowOf(page, "sso-saml/");
  assert.match(old, /title="2 changed">2<.*title="16 moved away&#10;\d+ files? moved to packages\/cli\/src\/modules\/inbound-auth-core\//);
  // Both places are inside this directory, so nothing has left it.
  assert.doesNotMatch(rowOf(page, "src/modules/"), /moved away/);
});

test("the page without required spots, without a description, and with missing data", () => {
  const data = pullRequest([changed("src/a.ts")], { headTree: null, totals: { files: 401, additions: 900, deletions: 1 } });
  const page = toPage(createOverview(data));
  const text = toText(createOverview(data));
  for (const output of [page, text.replace(/\s+/g, " ")]) {
    assert.match(output, /No built-in rule matched/);
    assert.match(output, /does not mean there is nothing to check/);
    assert.match(output, /400 files with 899 added and 1 deleted line/);
    assert.match(output, /did not deliver the complete project/);
    assert.ok(output.indexOf("400 files") < output.search(/<b>1<\/b> changed line|1 file: 1 changed/));
  }
  assert.match(page, /The author wrote no description/);
  assert.match(toPage(createOverview({ ...data, description: "<!-- template -->\r\n" })), /The author wrote no description/);
});

test("foreign text stays text", () => {
  const path = `src/${HOSTILE.replaceAll("/", "")}/auth.ts`;
  const files = [changed(path), changed(`new/${HOSTILE.replaceAll("/", "")}`, { status: "renamed", previousPath: "old/<b>" })];
  const baseTree = [blob("src/<img src=x>", "1", 1), { path: "src", directory: true, sha: "2", size: 0 }];
  const overview = createOverview(pullRequest(files, { title: HOSTILE, description: `${HOSTILE}\nsecond`, baseTree }));
  const page = toPage(overview);
  assert.doesNotMatch(page, /<script|<img|<b>\/?<|[\u202E\u001b]/);
  assert.match(page, /\\u\{202e\}gpj\.exe/);
  checkLinks(page);
  assert.doesNotMatch(toText(overview), /[\u202E\u001b]/);
});

test("sizes are shown next to lines and with their unit", () => {
  const zero = { additions: 0, hasPatch: false };
  const files = [changed("src/a.ts", { additions: 5 }), changed("assets/a.glb", zero), changed("assets/b.svg", { additions: 1200 })];
  const page = toPage(createOverview(pullRequest(files, { baseTree: [blob("assets/a.glb", "1", 2e6)], headTree: [blob("assets/a.glb", "2", 3e6)] })));
  assert.match(page, /1 file without lines<\/dt><dd>3\.0 MB<\/dd><dd class="note">1\.0 MB more than before/);
  assert.match(page, /1,200<small class="unit"> lines<\/small><small class="size">\+ 3\.0 MB<\/small>/);
  assert.match(page, /a\.glb<\/a> <small class="from">was 2\.0 MB<\/small>/);
});

test("an empty pull request and a very wide one", () => {
  assert.match(toPage(createOverview(pullRequest([]))), /No changed files/);
  const files = Array.from({ length: 12 }, (_, n) => changed(`d${n}/a.ts`, { additions: 20 - n }));
  const page = toPage(createOverview(pullRequest(files)));
  assert.match(page, /4 smaller directories/);
  assert.equal(page.match(/class="row file[ "]/g)?.length, 12);
  checkLinks(page);
});

test("required spots are counted only where nothing below says it", async () => {
  const page = toPage(await exampleOverview("n8n-48141"));
  assert.match(page, /details\[open\]\+\.why\{display:none\}/);
  // The switch directly follows the directory it belongs to, otherwise this rule would not hide it.
  assert.equal(page.match(/<\/details><details class="more why"/g)!.length + page.match(/<\/div><details class="more why"/g)!.length, page.match(/class="more why"/g)!.length);
  const text = toText(await exampleOverview("n8n-48141"));
  assert.deepEqual(text.replace(/\s+/g, " ").match(/\d TO READ/g), ["2 TO READ", "1 TO READ"]);
});

test("small pull requests have short bars, and each category its own scale", () => {
  const page = toPage(createOverview(pullRequest([changed("src/a.ts", { additions: 5 }), changed("docs/a.md", { additions: 2000 })])));
  assert.match(page, /full bar = 500 lines/);
  assert.match(page, /full bar = 2,000 lines/);
  assert.match(rowOf(page, "src/"), /class="changed" style="width:1\.00%"/);
});

test("each state has its own column, and only states that occur get one", async () => {
  const one = toPage(createOverview(pullRequest([changed("src/a.ts")])));
  assert.match(one, /--marks:1;/);
  assert.match(one, /class="row head".*title="Added plus deleted lines.*<b class="changed" title="Changed files">Δ<\/b><\/span><\/div>/);
  // For a single file, the bar shows the state, also in words.
  assert.match(one, /<span class="bar" role="img" title="changed"><i class="changed" [^>]*><\/i><\/span><span class="n">1<\/span><span class="marks"><\/span>/);
  const image = toPage(createOverview(pullRequest([changed("a.png", { additions: 0, hasPatch: false })])));
  assert.match(image, /<span class="bar" role="img" title="changed"><i class="changed"/);
  const page = toPage(await exampleOverview("n8n-48141"));
  const used = ["new", "changed", "moved", "deleted", "away"].filter((m) => page.includes(`.marks>.${m}{grid-column:`));
  assert.ok(page.includes(`--marks:${used.length};`));
  for (const [, m] of page.matchAll(/<span class="(?!bar)(\w+)" role="img"/g)) assert.ok(used.includes(m!), m);
  assert.ok(used.includes("away") && used.includes("moved"));
});

test("a file renamed in place has one row", () => {
  const page = toPage(createOverview(pullRequest([changed("src/b.ts", { status: "renamed", previousPath: "src/a.ts" })])));
  assert.match(page, /renamed, was a\.ts/);
  assert.doesNotMatch(page, /class="row file gone|place a file has left/);
});

test("the description keeps its form but nothing else", () => {
  const cases: [string, string][] = [
    ['<h1 dir="auto">A</h1><p class="x" onclick="y">b<br>c</p>', "<h3>A</h3><p>b<br>c</p>"],
    ["<script>alert(1)</script><style>p{}</style><svg><title>t</title></svg><p>x</p>", "<p>x</p>"],
    ['<a href="javascript:alert(1)">a</a><a href="java&#115;cript:x">b</a><a href="#read">c</a>', "abc"],
    ['<a href="https://e.org/?a=1&amp;b=%22">x</a>', '<a href="https://e.org/?a=1&amp;b=%22" target="_blank" rel="noreferrer">x</a>'],
    ['<img src="https://e.org/i.png" alt="a &quot;<b>&quot;">', "<small>[image: a &quot;&lt;b&gt;&quot;]</small>"],
    ["</div></details></main><p>open<ul><li>x", "<p>open<ul><li>x</li></ul></p>"],
    ['<input type="checkbox" checked=""> a', "☑  a"],
    ["&lt;script&gt; &#x202e; \u001b < b", "&lt;script&gt; \\u{202e} \\u{1b} &lt; b"],
    ["<!-- <b>x</b> --><iframe src=x></iframe><form><button>ok</button></form>", "ok"],
  ];
  for (const [html, expected] of cases) assert.equal(safeHtml(html), expected);
  const start = performance.now();
  for (const part of ['<a "', "<a", "<!--", "<b>", "&#"]) safeHtml(part.repeat(20_000));
  assert.ok(performance.now() - start < 2000);
});

test("a spot to read is connected in the tree, in its row and in the list", async () => {
  const o = await exampleOverview("n8n-48141");
  const page = toPage(o);
  for (const path of o.requiredSpots) {
    const n = o.files.findIndex((f) => f.path === path);
    assert.match(page, new RegExp(`class="row file[^"]* r${n}"`));
    assert.match(page, new RegExp(`<li class="r${n}">`));
    assert.match(page, new RegExp(`<li class="spot r${n}">`));
    assert.ok(page.includes(`body:has(.r${n}:hover)`));
  }
});

test("the ruler shows when a pull request is larger than it", () => {
  const ruler = (additions: number) => /class="(ruler[^"]*)"/.exec(toPage(createOverview(pullRequest([changed("a.ts", { additions })]))))![1];
  assert.deepEqual([ruler(1_000_000), ruler(1_000_001)], ["ruler", "ruler beyond"]);
});

test("the description names its author, as text", () => {
  const page = (author: string | null) => toPage(createOverview(pullRequest([changed("a.ts")], { author, description: "x" })));
  assert.match(page("<b>eve"), /<summary>Description by &lt;b&gt;eve<\/summary>/);
  assert.match(page(null), /<summary>Author's description<\/summary>/);
});

test("the order and the unchanged neighbors are switched separately", async () => {
  const page = toPage(await exampleOverview("deno-37096"));
  assert.match(page, /id="by-size" checked>/);
  assert.match(page, /id="by-name">/);
  // Without the other order, changed rows come first and unchanged ones after them.
  const cli = page.slice(page.indexOf("<span>cli/"));
  assert.ok(cli.indexOf("<span>tools/") < cli.indexOf(">benches/<"));
});

test("changed and unchanged entries share one order: directories first, then by name", () => {
  const names = ["b10.ts", "b9.ts", "A.ts", "z", "m"];
  const baseTree = [folder("m"), blob("m/x", "1", 1), blob("b9.ts", "2", 1), blob("A.ts", "3", 1), blob("README.md", "4", 1)];
  const page = toPage(createOverview(pullRequest([changed("z/f.ts", { additions: 9 }), changed("b10.ts"), changed("README.md")], { baseTree })));
  const main = page.slice(page.indexOf('id="c-main"'), page.indexOf('id="c-other"'));
  const order = new Map([...main.matchAll(/--o:(\d+)">.*?class="name"><span>(?:<a [^>]*>)?([^<]+)/g)].map((m) => [m[2]!.replace("/", "").trim(), Number(m[1])]));
  const sorted = [...order].filter(([n]) => n !== "f.ts").sort((a, b) => a[1] - b[1]).map(([n]) => n);
  assert.deepEqual(sorted, ["m", "z", "A.ts", "b9.ts", "b10.ts", "README.md"]);
  assert.ok(names.every((n) => order.has(n)));
  assert.match(main, /README\.md <small class="from"><a href="#f-\d+">changes listed below/);
  checkLinks(page);
});
