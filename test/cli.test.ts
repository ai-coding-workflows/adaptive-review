import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Overview } from "../src/overview.ts";
import { fakeGh, fakePrograms } from "./helpers.ts";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const GH = fakeGh();
const DENO = "github:denoland/deno#37096";

function run(args: string[], programs: Record<string, string> = { gh: GH }, config = mkdtempSync(join(tmpdir(), "adaptive-review-test-"))): Promise<{ code: number; stdout: string; stderr: string; temp: string }> {
  const temp = mkdtempSync(join(tmpdir(), "adaptive-review-test-"));
  const env = { PATH: fakePrograms(programs), HOME: temp, XDG_CONFIG_HOME: config, APPDATA: config, TMPDIR: temp };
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

const rulesFor = (name: string, path: string) => JSON.stringify({ readLineByLine: [{ name, paths: [path], reason: "Because." }] });
const spotNames = (stdout: string) => (JSON.parse(stdout) as Overview).files.flatMap((f) => f.rules).filter((r) => r.origin !== "built-in").map((r) => `${r.origin} ${r.name}`);

test("rules come from the project and the personal file, and --rules replaces only the project's", async () => {
  const config = mkdtempSync(join(tmpdir(), "adaptive-review-test-"));
  mkdirSync(join(config, "adaptive-review"));
  writeFileSync(join(config, "adaptive-review", "rules.json"), rulesFor("Mine", "cli/tools/publish/auth.rs"));
  const local = join(config, "local.json");
  writeFileSync(local, rulesFor("Draft", "cli/tools/publish/auth.rs"));
  const gh = fakeGh(rulesFor("Theirs", "cli/tools/publish/auth.rs"));
  assert.deepEqual(spotNames((await run([DENO, "--json"], { gh }, config)).stdout), ["project Theirs", "personal Mine"]);
  assert.deepEqual(spotNames((await run([DENO, "--json", "--rules", local], { gh }, config)).stdout), ["local Draft", "personal Mine"]);
  assert.match((await run([DENO, "--text", "--rules", local], { gh }, config)).stdout.replace(/\s+/g, " "), /in place of the project's rules/);
});

test("mistakes in own rules end the command before any request", async () => {
  const gh = `require("node:fs").writeFileSync(process.env.TMPDIR + "/called", "")`;
  const config = mkdtempSync(join(tmpdir(), "adaptive-review-test-"));
  const file = join(config, "rules.json");
  writeFileSync(file, '{"readLinebyLine": []}');
  const typo = await run([DENO, "--rules", file], { gh });
  assert.deepEqual([typo.code, typo.stdout, existsSync(join(typo.temp, "called"))], [2, "", false]);
  assert.ok(typo.stderr.includes(file) && typo.stderr.includes('unknown key "readLinebyLine"'));
  const missing = await run([DENO, "--rules", join(config, "none.json")], { gh });
  assert.equal(missing.code, 2);
  assert.match(missing.stderr, /none\.json could not be read/);
  mkdirSync(join(config, "adaptive-review"));
  writeFileSync(join(config, "adaptive-review", "rules.json"), "{");
  const personal = await run([DENO], { gh }, config);
  assert.equal(personal.code, 1);
  assert.match(personal.stderr, /not valid JSON/);
});
