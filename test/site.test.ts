import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { startPage } from "../scripts/build-site.ts";
import { toPage } from "../src/page.ts";
import { parseRules } from "../src/rules-file.ts";
import { exampleOverview } from "./helpers.ts";

test("the start page of the website states the numbers of its examples", async () => {
  const overview = await exampleOverview("deno-37096");
  const page = startPage([{ name: "deno-37096", note: "Note", overview }], "2026-12-31");
  assert.match(page, /href="deno-37096\.html"/);
  assert.match(page, /11,428 changed lines in 102 files/);
  assert.match(page, /3 files to read line by line/);
  assert.match(toPage(overview), /<b>11,428<\/b> changed lines in <b>102 files<\/b>/);
});

test("the start page has no scripts, loads nothing and escapes titles", async () => {
  const overview = await exampleOverview("deno-37096");
  const hostile = { ...overview, pullRequest: { ...overview.pullRequest, title: "<script>alert(1)</script>" } };
  const page = startPage([{ name: "x", note: "", overview: hostile }], "2026-12-31");
  assert.doesNotMatch(page, /<script|<img|<link|src=|url\(/);
  assert.match(page, /&lt;script/);
});

test("both pages have the switch between light and dark, and the schema names its public address", async () => {
  const overview = await exampleOverview("deno-37096");
  for (const page of [toPage(overview), startPage([], "2026-12-31")]) {
    assert.equal(page.match(/id="theme"/g)?.length, 1);
    assert.match(page, /prefers-color-scheme:dark\)\{:root:has\(#theme:checked\)\{color-scheme:light/);
  }
  const { $id } = JSON.parse(readFileSync(new URL("../schema/rules.schema.json", import.meta.url), "utf8")) as { $id: string };
  const rules = readFileSync(new URL("../.github/adaptive-review.json", import.meta.url), "utf8");
  assert.equal((JSON.parse(rules) as { $schema: string }).$schema, $id);
  assert.ok(parseRules(rules).areas.length);
});

test("the example in the README is a valid rules file", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.equal(parseRules(/```json\n([\s\S]*?)```/.exec(readme)![1]!).readLineByLine.length, 1);
});
