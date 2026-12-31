import assert from "node:assert/strict";
import { test } from "node:test";
import { UserError } from "../src/errors.ts";
import { loadPullRequest, runGh, type RunGh } from "../src/github.ts";
import { createOverview } from "../src/overview.ts";
import { example, fakePrograms, recording, replay } from "./helpers.ts";

const reference = { owner: "o", repo: "r", number: 1 };
const HEAD = "a".repeat(40);
const NEXT = "c".repeat(40);

async function withPath<T>(path: string, action: () => Promise<T>): Promise<T> {
  const old = process.env.PATH;
  process.env.PATH = path;
  try {
    return await action();
  } finally {
    process.env.PATH = old;
  }
}

test("the recorded examples are complete", async () => {
  assert.equal((await example("deno-37096")).files.length, 102);
  assert.equal((await example("excalidraw-12849")).files.length, 70);
});

test("totals match GitHub", async () => {
  const { totals, missing } = createOverview(await example("deno-37096"));
  assert.deepEqual([totals.additions, totals.deletions, totals.files, missing], [724, 10704, 102, null]);
});

test("reads several pages from a real process, ignores hints and a missing .gitattributes", async () => {
  const log = `${fakePrograms({})}/log`;
  const programs = fakePrograms({
    gh: `
const fs = require("node:fs"), args = process.argv.slice(2), path = args.at(-1);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(args) + "\\n");
console.error("hint: a new version is available");
const file = (n) => ({ filename: "f" + n, status: "modified", additions: 1, deletions: 0, patch: "", contents_url: "https://x/?ref=${HEAD}" });
if (path.includes("/files?")) console.log(JSON.stringify([[file(1), file(2)], [file(3)]]));
else if (path.endsWith("/commits/HEAD")) console.log("${NEXT}");
else if (path.includes("/contents/")) { console.error("gh: Not Found (HTTP 404)"); process.exit(1); }
else if (path.includes("/trees/")) console.log(JSON.stringify({ truncated: false, tree: [] }));
else console.log(JSON.stringify({ title: "T", body: null, additions: 3, deletions: 0, changed_files: 3, base: { sha: "${"b".repeat(40)}" }, head: { sha: "${HEAD}" } }));`,
  });
  const data = await withPath(programs, () => loadPullRequest(reference, runGh));
  assert.deepEqual(data.files.map((f) => f.path), ["f1", "f2", "f3"]);
  assert.equal(data.attributes, "");
  assert.equal(data.description, "");
  const { readFileSync } = await import("node:fs");
  const calls = readFileSync(log, "utf8").trim().split("\n").map((line) => JSON.parse(line) as string[]);
  assert.equal(data.projectRules, null);
  assert.equal(calls.length, 7);
  for (const args of calls) {
    assert.deepEqual(args.slice(0, 5), ["api", "--hostname", "github.com", "--method", "GET"]);
    assert.ok(!args.some((a) => /^(-f|-F|--field|--raw-field|--input)/.test(a)));
  }
});

const failures: [string, string | null, RegExp][] = [
  ["gh missing", null, /not installed.*cli\.github\.com/s],
  ["not signed in", `console.error("To get started with GitHub CLI, please run: gh auth login"); process.exit(4)`, /not signed in.*gh auth login/s],
  ["expired sign-in", `console.error("gh: Bad credentials (HTTP 401)"); process.exit(1)`, /not signed in/],
  ["unknown pull request", `console.error("gh: Not Found (HTTP 404)"); process.exit(1)`, /does not exist.*no access/s],
  ["no network", `console.error("error connecting to api.github.com\\ncheck your internet connection"); process.exit(1)`, /cannot be reached/],
  ["request limit", `console.error("gh: API rate limit exceeded for user ID 1. (HTTP 403)"); process.exit(1)`, /request limit/],
  ["anything else", `console.error("gh: Server \\u001b[31mError (HTTP 502)"); process.exit(1)`, /did not answer as expected: gh: Server \\u\{1b\}\[31mError/],
];
for (const [name, code, message] of failures) {
  test(`explains: ${name}`, async () => {
    const programs = fakePrograms(code === null ? {} : { gh: code });
    await assert.rejects(withPath(programs, () => loadPullRequest(reference, runGh)), (e) => e instanceof UserError && e.exitCode === 1 && message.test(e.message));
  });
}

test("names missing files and lines", async () => {
  const r = recording("excalidraw-12849");
  const file = { ...r.files[0]!, additions: 2, deletions: 1 };
  r.files = Array.from({ length: 3000 }, (_, n) => ({ ...file, filename: `f${n}` }));
  r.pull = { ...r.pull, changed_files: 3400, additions: 6900, deletions: 3400 };
  const overview = createOverview(await loadPullRequest(reference, replay(r)));
  assert.deepEqual(overview.missing, { files: 400, additions: 900, deletions: 400 });
  assert.equal(overview.files.length, 3000);
});

/** The file list belongs to a newer commit for the given number of attempts. */
function pushes(count: number): { run: RunGh; attempts: () => number } {
  let attempts = 0;
  const pull = { title: "T", body: "", additions: 1, deletions: 0, changed_files: 1, base: { sha: "b".repeat(40) }, head: { sha: HEAD } };
  return {
    attempts: () => attempts,
    run: async (args) => {
      const path = args.at(-1)!;
      if (path.includes("/files?")) {
        const ref = attempts++ < count ? NEXT : HEAD;
        return JSON.stringify([[{ filename: "a.ts", status: "modified", additions: 1, deletions: 0, patch: "", contents_url: `https://x/a.ts?ref=${ref}` }]]);
      }
      if (path.includes("/trees/")) return JSON.stringify({ truncated: false, tree: [] });
      return path.includes("/contents/") ? "" : JSON.stringify(pull);
    },
  };
}

test("loads again after one push and gives up after two", async () => {
  const one = pushes(1);
  assert.equal((await loadPullRequest(reference, one.run)).files.length, 1);
  assert.equal(one.attempts(), 2);
  const two = pushes(2);
  await assert.rejects(loadPullRequest(reference, two.run), /changed twice/);
  assert.equal(two.attempts(), 2);
});

test("works without a complete project tree", async () => {
  const r = recording("deno-37096");
  r.baseTree = { truncated: true, tree: [] };
  const overview = createOverview(await loadPullRequest(reference, replay(r)));
  assert.equal(overview.projectTreeComplete, false);
  assert.equal(overview.totals.lines, 11428);
  assert.deepEqual(overview.tree.main.unchanged, []);
});
