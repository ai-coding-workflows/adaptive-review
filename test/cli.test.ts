import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { fakePrograms } from "./helpers.ts";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const DATA = JSON.stringify(fileURLToPath(new URL("data/deno-37096.json", import.meta.url)));
const GH = `
const d = JSON.parse(require("node:fs").readFileSync(${DATA}, "utf8")), path = process.argv.at(-1);
console.log(path.includes("/files?") ? JSON.stringify([d.files]) : path.includes("/contents/") ? d.attributes ?? "" : path.includes("/trees/") ? JSON.stringify(path.includes(d.pull.base.sha) ? d.baseTree : d.headTree) : JSON.stringify(d.pull));`;
const DENO = "github:denoland/deno#37096";

function run(args: string[], programs: Record<string, string> = { gh: GH }): Promise<{ code: number; stdout: string; stderr: string; temp: string }> {
  const temp = mkdtempSync(join(tmpdir(), "adaptive-review-test-"));
  const env = { PATH: fakePrograms(programs), HOME: process.env.HOME, TMPDIR: temp };
  return new Promise((done) => {
    execFile(process.execPath, [CLI, ...args], { env, maxBuffer: 1e8 }, (error, stdout, stderr) => done({ code: error ? Number(error.code) : 0, stdout, stderr, temp }));
  });
}

test("help and version", async () => {
  assert.match((await run(["--help"])).stdout, /--out <file>/);
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal((await run(["--version"])).stdout, `${version}\n`);
});

test("wrong input ends with status 2 and without a request", async () => {
  for (const args of [[], ["x"], ["a", "b"], [DENO, "--text", "--json"], ["--nope"], ["https://gitlab.com/a/b/pull/1"]]) {
    const result = await run(args, { gh: `require("node:fs").writeFileSync(process.env.TMPDIR + "/called", "")` });
    assert.equal(result.code, 2, args.join(" "));
    assert.equal(result.stdout, "");
    assert.ok(!existsSync(join(result.temp, "called")));
  }
});

test("a failure prints one message, status 1 and no page", async () => {
  const { code, stdout, stderr } = await run([DENO], {});
  assert.deepEqual([code, stdout], [1, ""]);
  assert.match(stderr, /not installed/);
  assert.doesNotMatch(stderr, /\n\s+at /);
});

test("JSON and text go to the standard output", async () => {
  const json = await run([DENO, "--json"]);
  assert.equal((JSON.parse(json.stdout) as { files: unknown[] }).files.length, 102);
  assert.match((await run([DENO, "--text"])).stdout, /102 files: 14 new/);
});

test("the page is private and succeeds without a browser", { skip: process.platform === "win32" }, async () => {
  const { code, stdout, stderr } = await run([DENO]);
  const file = stdout.trim();
  assert.equal(code, 0);
  assert.match(stderr, /could not be opened/);
  assert.match(readFileSync(file, "utf8"), /^<!doctype html>/);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(statSync(dirname(file)).mode & 0o777, 0o700);
});

test("the page is opened, but not with --out", { skip: process.platform !== "linux" }, async () => {
  const programs = { gh: GH, "xdg-open": `require("node:fs").writeFileSync(process.env.TMPDIR + "/opened", process.argv[2])` };
  const opened = await run([DENO], programs);
  assert.equal(readFileSync(join(opened.temp, "opened"), "utf8"), opened.stdout.trim());
  assert.equal(opened.stderr, "");
  const file = join(opened.temp, "page.html");
  const chosen = await run([DENO, "--out", file], programs);
  assert.deepEqual([chosen.stdout, existsSync(file), existsSync(join(chosen.temp, "opened"))], [`${file}\n`, true, false]);
  const failed = await run([DENO, "--out", join(opened.temp, "missing", "page.html")], programs);
  assert.equal(failed.code, 1);
  assert.match(failed.stderr, /could not be written/);
});
