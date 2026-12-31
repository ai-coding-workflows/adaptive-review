import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Ajv } from "ajv";
import { loadPullRequest, type RunGh } from "../src/github.ts";
import { toJson } from "../src/json.ts";
import { createOverview, type OwnRules } from "../src/overview.ts";
import { personalFile } from "../src/own-rules.ts";
import { toPage } from "../src/page.ts";
import { parseRules, RulesError } from "../src/rules-file.ts";
import { toText } from "../src/text.ts";
import { changed, example, exampleOverview, pullRequest, recording, replay } from "./helpers.ts";
import type { ChangedFile, PullRequestData } from "../src/github.ts";

const schema = JSON.parse(readFileSync(new URL("../schema/rules.schema.json", import.meta.url), "utf8")) as object;
const COMMIT = "d".repeat(40);
const RULE = { name: "Pricing", paths: ["src/pricing/**"], reason: "Costs money." };
const AREA = { name: "Web", paths: ["web/**"] };
const project = (content: unknown): Partial<PullRequestData> => ({ projectRules: { text: JSON.stringify(content), commit: COMMIT } });
const names = (files: ChangedFile[], content: unknown) => createOverview(pullRequest(files, project(content))).files.map((f) => f.rules.map((r) => r.name).join());

test("the schema and the tool accept and reject the same files", () => {
  const rule = (more: object) => ({ readLineByLine: [{ ...RULE, ...more }] });
  const valid = [{}, { $schema: "https://x.example/any.json" }, { areas: [], readLineByLine: [] }, { areas: [AREA], readLineByLine: [RULE] }, rule({ name: "é".repeat(60) }), rule({ name: "👨".repeat(60) }), rule({ paths: ["/a", "**", "*.sql", "a/!b", "[ab]/c"] })];
  const invalid = [
    null, [], "x", 1, { readLinebyLine: [] }, { $schema: 1 }, { areas: {} }, { areas: [null] }, { areas: [{ name: "A" }] }, { areas: [{ paths: ["a"] }] }, { areas: [{ ...AREA, reason: "x" }] }, { areas: null },
    { readLineByLine: [{ name: "A", paths: ["a"] }] }, rule({ name: "" }), rule({ name: " " }), rule({ name: "a".repeat(61) }), rule({ reason: "a".repeat(301) }), rule({ reason: null }), rule({ extra: true }),
    rule({ paths: [] }), rule({ paths: "a" }), rule({ paths: [""] }), rule({ paths: [1] }), rule({ paths: ["src/"] }), rule({ paths: ["!src"] }), rule({ paths: ["./src/**"] }), rule({ paths: ["a".repeat(201)] }), rule({ paths: Array(101).fill("a") }),
    { areas: Array(51).fill(AREA) }, { readLineByLine: Array(201).fill(RULE) },
  ];
  const check = new Ajv().compile(schema);
  const accepts = (content: unknown) => {
    try {
      parseRules(JSON.stringify(content));
      return true;
    } catch (error) {
      assert.ok(error instanceof RulesError, String(error));
      return false;
    }
  };
  for (const [expected, list] of [[true, valid], [false, invalid]] as const) {
    for (const content of list) assert.deepEqual([accepts(content), check(content)], [expected, expected], JSON.stringify(content).slice(0, 100));
  }
});

test("messages name the place and the mistake", () => {
  const cases: [string, RegExp][] = [
    ["{", /not valid JSON/], ['{"x\\u202e": 1}', /unknown key "x\\u\{202e\}"/], [JSON.stringify({ areas: [AREA, { name: "B", paths: ["b/"] }] }), /^areas\[1\]\.paths\[0\]: .*"b\/\*\*"/],
    [JSON.stringify({ readLineByLine: [{ name: "A", paths: ["a"] }] }), /^readLineByLine\[0\]: "reason" is missing/], [" ".repeat(65537), /64 KB/],
    [JSON.stringify({ areas: Array(4).fill({ name: "A", paths: Array(100).fill("a") }) }), /300 path patterns/],
  ];
  for (const [content, message] of cases) assert.throws(() => parseRules(content), (error: Error) => error instanceof RulesError && message.test(error.message), content.slice(0, 60));
  assert.deepEqual(parseRules("\uFEFF{}"), { areas: [], readLineByLine: [] });
});

test("rules match every kind of file and both places of a moved one", () => {
  const moved = (previousPath: string, path: string, additions: number) => changed(path, { status: "renamed", previousPath, additions, hasPatch: additions > 0 });
  assert.deepEqual(names([changed("src/pricing/a.test.ts"), changed("src/other.ts")], { readLineByLine: [RULE] }), ["", "Pricing"]);
  assert.deepEqual(names([changed("src/pricing/a.png", { additions: 0, hasPatch: false })], { readLineByLine: [RULE] }), ["Pricing"]);
  assert.deepEqual(names([moved("src/pricing/a.ts", "src/x/a.ts", 3)], { readLineByLine: [RULE] }), ["Pricing"]);
  assert.deepEqual(names([moved("src/pricing/a.ts", "src/x/a.ts", 0)], { readLineByLine: [RULE] }), ["Pricing"]);
  assert.deepEqual(names([moved("src/pricing/a.ts", "src/pricing/b.ts", 0)], { readLineByLine: [RULE] }), [""]);
});

test("rules only add, and a file with several rules is one spot", () => {
  const files = [changed("src/auth.ts"), changed(".github/adaptive-review.json")];
  const own: OwnRules = { personal: { file: "/p.json", rules: parseRules(JSON.stringify({ readLineByLine: [{ ...RULE, name: "Mine", paths: ["**"] }] })) } };
  const o = createOverview(pullRequest(files, project({ readLineByLine: [{ ...RULE, name: "Theirs", paths: ["src/**"] }] })), own);
  assert.equal(o.requiredSpots.length, 2);
  assert.deepEqual(o.files.map((f) => f.rules.map((r) => `${r.origin}: ${r.name}`)), [["built-in: Review control", "personal: Mine"], ["built-in: Access control", "project: Theirs", "personal: Mine"]]);
});

test("no rules file changes nothing, and the examples keep every built-in spot", async () => {
  for (const name of ["deno-37096", "n8n-48141"]) {
    const plain = await exampleOverview(name);
    assert.deepEqual([plain.areas, plain.ruleSources], [null, []]);
    const more = createOverview({ ...(await example(name)), ...project({ readLineByLine: [{ ...RULE, paths: ["**"] }] }) });
    // Files that only moved within the paths of a rule do not have to be read.
    assert.equal(more.requiredSpots.length, plain.files.filter((f) => f.state !== "moved" || f.additions + f.deletions).length);
    for (const [n, f] of plain.files.entries()) for (const r of f.rules) assert.ok(more.files[n]!.rules.some((x) => x.name === r.name && x.origin === "built-in"));
  }
});

test("areas add up to the totals, and the first match counts", async () => {
  for (const name of ["deno-37096", "excalidraw-12849", "excalidraw-12832", "n8n-48141"]) {
    const areas = [{ name: "Tests", paths: ["tests/**", "**/*.test.*"] }, { name: "All TypeScript", paths: ["*.ts"] }, { name: "Unused", paths: ["nothing/here"] }];
    const o = createOverview({ ...(await example(name)), ...project({ areas }) });
    for (const key of ["files", "lines", "requiredSpots"] as const) assert.equal(o.areas!.reduce((n, a) => n + a.sums[key], 0), o.totals[key], `${name} ${key}`);
    assert.deepEqual(o.areas!.flatMap((a) => a.files).sort(), o.files.map((f) => f.path).sort());
    assert.ok(!o.areas!.some((a) => a.name === "Unused"));
    assert.equal(o.areas!.findIndex((a) => a.name === null), o.areas!.some((a) => a.name === null) ? o.areas!.length - 1 : -1);
  }
  const both = [{ name: "Frontend", paths: ["a/**"] }, { name: "Tooling", paths: ["a/**"] }];
  assert.deepEqual(createOverview(pullRequest([changed("a/x.ts")], project({ areas: both }))).areas!.map((a) => a.name), ["Frontend"]);
});

test("one file defines the areas: local or project first, otherwise the personal one", () => {
  const own: OwnRules = { personal: { file: "/p.json", rules: parseRules(JSON.stringify({ areas: [{ name: "Mine", paths: ["**"] }] })) } };
  const area = (content: unknown) => createOverview(pullRequest([changed("web/a.ts")], project(content)), own).areas![0]!.name;
  assert.deepEqual([area({ areas: [AREA] }), area({ readLineByLine: [RULE] })], ["Web", "Mine"]);
});

test("a mistake in the project's file is a warning, and the built-in rules stay", () => {
  const o = createOverview(pullRequest([changed("src/auth.ts"), changed("src/pricing/a.ts")], project({ readLinebyLine: [RULE] })));
  assert.deepEqual(o.requiredSpots, ["src/auth.ts"]);
  for (const output of [toPage(o), toText(o).replace(/\s+/g, " ")]) assert.match(output, /project rules in \.github\/adaptive-review\.json do not apply\. unknown key (&quot;|")readLinebyLine/);
  const failed = createOverview(pullRequest([changed("a.ts")], { projectRules: { problem: "GitHub cannot be reached." } }));
  assert.match(toText(failed).replace(/\s+/g, " "), /do not apply\. GitHub cannot be reached/);
  assert.match(toText(failed), /No built-in rule matched/);
});

test("the project's file comes from the default branch and from nowhere else", async () => {
  const paths: string[] = [];
  const answer = replay(recording("deno-37096"));
  const rules = JSON.stringify({ readLineByLine: [RULE] });
  const run = (failure = ""): RunGh => async (args) => {
    const path = args.at(-1)!;
    paths.push(path);
    if (path.includes("/contents/.github/")) return rules;
    if (failure && path.endsWith("/commits/HEAD")) return failure;
    return answer(args);
  };
  const reference = { owner: "denoland", repo: "deno", number: 37096 };
  assert.deepEqual((await loadPullRequest(reference, run())).projectRules, { text: rules, commit: COMMIT });
  assert.deepEqual(paths.filter((p) => p.includes(".github")), [`repos/denoland/deno/contents/.github/adaptive-review.json?ref=${COMMIT}`]);
  assert.ok("problem" in (await loadPullRequest(reference, run("no commit"))).projectRules!);
  paths.length = 0;
  assert.equal((await loadPullRequest(reference, run(), { projectRules: false })).projectRules, null);
  assert.ok(!paths.some((p) => p.includes(".github") || p.endsWith("/commits/HEAD")));
});

test("page, text and JSON show areas and origins, and foreign text stays text", () => {
  const hostile = '<script>alert(1)</script>"\u202E';
  const content = { areas: [{ name: hostile, paths: ["src/**"] }], readLineByLine: [{ name: hostile, paths: ["src/**"], reason: hostile }] };
  const o = createOverview(pullRequest([changed("src/a.ts"), changed("b.ts")], project(content)));
  const page = toPage(o);
  assert.doesNotMatch(page, /<script|\u202E/);
  assert.match(page, /<h2>Areas<\/h2>.*Everything else/s);
  assert.match(page, /<small>project rule<\/small>/);
  assert.match(page, new RegExp(`href="https://github\\.com/o/r/blob/${COMMIT}/\\.github/adaptive-review\\.json"`));
  const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(toText(o), /\u202E/);
  assert.match(toText(o), /\nAreas .*\n/);
  for (const line of toText(o).split("\n")) assert.ok(line.length <= 80 || !line.trim().includes(" "), line);
  assert.equal((JSON.parse(toJson(o)) as { areas: { name: string }[] }).areas[0]!.name, hostile);
  assert.match(toText(createOverview(pullRequest([changed("b.ts")], project({ readLineByLine: [RULE] })))), /^No rule matched$/m);
});

test("the personal file has a fixed place on each system", () => {
  assert.equal(personalFile("linux", {}, "/home/a"), join("/home/a", ".config", "adaptive-review", "rules.json"));
  assert.equal(personalFile("darwin", { XDG_CONFIG_HOME: "/x" }, "/Users/a"), join("/x", "adaptive-review", "rules.json"));
  assert.equal(personalFile("linux", { XDG_CONFIG_HOME: "relative" }, "/home/a"), join("/home/a", ".config", "adaptive-review", "rules.json"));
  assert.equal(personalFile("win32", { APPDATA: "/app" }, "/u"), join("/app", "adaptive-review", "rules.json"));
});

test("patterns made to be slow take effort in proportion to the number of files", () => {
  const files = Array.from({ length: 300 }, (_, n) => changed(`${"aaaaaaaaaa/".repeat(12)}${"a".repeat(40)}${n}.ts`, { status: "renamed", previousPath: `${"aaaaaaaaab/".repeat(12)}${"a".repeat(40)}${n}.ts` }));
  const paths = Array.from({ length: 100 }, (_, n) => `**/${"*a".repeat(20)}/**/${"a*".repeat(20)}b${n}`);
  const start = performance.now();
  createOverview(pullRequest(files, project({ readLineByLine: Array.from({ length: 3 }, () => ({ ...RULE, paths })) })));
  const time = performance.now() - start;
  // About 0.4 seconds here. GitHub lists at most ten times as many files.
  assert.ok(time < 5000, `${time} ms`);
});
