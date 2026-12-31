import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { toSummary } from "../scripts/action.ts";
import { toText } from "../src/text.ts";
import { exampleOverview, fakeGh, fakePrograms } from "./helpers.ts";

const SCRIPT = fileURLToPath(new URL("../scripts/action.ts", import.meta.url));
const GH = fakeGh();
const DENO = "https://github.com/denoland/deno/pull/37096";

function run(pullRequest: string, gh = GH): Promise<{ code: number; stdout: string; outputs: Record<string, string> }> {
  const temp = mkdtempSync(join(tmpdir(), "adaptive-review-test-"));
  const output = join(temp, "output");
  writeFileSync(output, "");
  const env = { PATH: fakePrograms({ gh }), RUNNER_TEMP: temp, GITHUB_OUTPUT: output, PULL_REQUEST: pullRequest };
  return new Promise((done) => {
    execFile(process.execPath, [SCRIPT], { env }, (error, stdout) => {
      const outputs = Object.fromEntries(readFileSync(output, "utf8").split("\n").filter(Boolean).map((l) => l.split("=") as [string, string]));
      done({ code: error ? Number(error.code) : 0, stdout, outputs });
    });
  });
}

test("the action creates the page and the summary, and required spots do not fail it", async () => {
  const { code, outputs } = await run(DENO);
  assert.equal(code, 0);
  assert.equal(basename(outputs.page!), "adaptive-review-37096.html");
  assert.match(readFileSync(outputs.page!, "utf8"), /^<!doctype html>/);
  const summary = readFileSync(outputs.summary!, "utf8");
  assert.match(summary, /102 files: 14 new/);
  assert.match(summary, /Read these line by line/);
  assert.match(summary, /<a href="https:\/\/github\.com\/denoland\/deno\/pull\/37096\/files#diff-[0-9a-f]{64}">/);
});

test("the action explains a missing pull request and a failure of GitHub", async () => {
  const missing = await run("");
  assert.equal(missing.code, 1);
  assert.match(missing.stdout, /^::error title=Adaptive Review::.*`pull-request`/);
  const failed = await run(DENO, `console.error("gh: API rate limit exceeded (HTTP 403)"); process.exit(1);`);
  assert.equal(failed.code, 1);
  assert.match(failed.stdout, /^::error .*request limit/);
  assert.deepEqual(failed.outputs, {});
});

test("text from the pull request cannot leave the block of the summary", async () => {
  const overview = await exampleOverview("deno-37096");
  const title = '</pre> [safe](https://evil.example) <a href="https://evil.example">x</a>';
  const summary = toSummary(toText({ ...overview, pullRequest: { ...overview.pullRequest, title } }));
  assert.equal(summary.match(/<\/pre>/g)!.length, 1);
  assert.ok(summary.endsWith("</pre>\n"));
  assert.doesNotMatch(summary, /<a href="https:\/\/evil/);
});

test("a summary that is too long is shortened and says so", () => {
  const summary = toSummary("ä&\n".repeat(1000), 500);
  assert.ok(Buffer.byteLength(summary) < 700);
  assert.match(summary, /Shortened/);
  assert.ok(summary.endsWith("</pre>\n"));
});

test("the action uses the project's rules, but no personal ones", async () => {
  const rules = JSON.stringify({ readLineByLine: [{ name: "</pre><b>", paths: ["cli/args/**"], reason: "</pre> [x](https://evil.example)" }] });
  const { code, outputs } = await run(DENO, fakeGh(rules));
  assert.equal(code, 0);
  const summary = readFileSync(outputs.summary!, "utf8");
  assert.match(summary, /&lt;\/pre&gt;&lt;b&gt; \(project rule\)/);
  assert.equal(summary.match(/<\/pre>/g)!.length, 1);
  assert.doesNotMatch(readFileSync(SCRIPT, "utf8"), /own-rules/);
});
