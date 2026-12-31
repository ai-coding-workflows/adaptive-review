import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPullRequest, NotFound, type ChangedFile, type PullRequestData, type RunGh, type TreeEntry } from "../src/github.ts";
import { createOverview, type Overview } from "../src/overview.ts";
import type { Directory } from "../src/tree.ts";

export interface Recording {
  pull: { title: string; user?: { login: string } | null; body: string | null; body_html?: string; additions: number; deletions: number; changed_files: number; base: { sha: string }; head: { sha: string } };
  files: { filename: string; previous_filename?: string; status: string; additions: number; deletions: number; patch?: string; contents_url?: string }[];
  attributes: string | null;
  baseTree: unknown;
  headTree: unknown;
}

export const recording = (name: string): Recording => JSON.parse(readFileSync(new URL(`data/${name}.json`, import.meta.url), "utf8")) as Recording;

/** Answers like `gh`, from recorded data. */
export const replay = (r: Recording): RunGh => async (args) => {
  const path = args.at(-1)!;
  if (path.includes("/files?")) return JSON.stringify([r.files.slice(0, 50), r.files.slice(50)]);
  if (path.endsWith("/commits/HEAD")) return `${"d".repeat(40)}\n`;
  if (path.includes("/contents/.github/")) throw new NotFound("Not found on GitHub.");
  if (path.includes("/contents/")) return r.attributes ?? "";
  if (path.includes("/git/trees/")) return JSON.stringify(path.includes(r.pull.base.sha) ? r.baseTree : r.headTree);
  return JSON.stringify(r.pull);
};

const loaded = new Map<string, Promise<PullRequestData>>();
export function example(name: string): Promise<PullRequestData> {
  const [repo, number] = [name.slice(0, name.lastIndexOf("-")), Number(name.slice(name.lastIndexOf("-") + 1))];
  const owner = { deno: "denoland", excalidraw: "excalidraw", n8n: "n8n-io" }[repo]!;
  if (!loaded.has(name)) loaded.set(name, loadPullRequest({ owner, repo, number }, replay(recording(name))));
  return loaded.get(name)!;
}
export const exampleOverview = async (name: string): Promise<Overview> => createOverview(await example(name));

export const changed = (path: string, more: Partial<ChangedFile> = {}): ChangedFile => ({
  path, previousPath: null, status: "modified", additions: 1, deletions: 0, hasPatch: true, ...more,
});
export const blob = (path: string, sha: string, size: number): TreeEntry => ({ path, directory: false, sha, size });
export const folder = (path: string): TreeEntry => ({ path, directory: true, sha: path, size: 0 });

export function pullRequest(files: ChangedFile[], more: Partial<PullRequestData> = {}): PullRequestData {
  const count = (key: "additions" | "deletions") => files.reduce((n, f) => n + f[key], 0);
  return {
    reference: { owner: "o", repo: "r", number: 1 }, title: "Title", author: null, description: "", descriptionHtml: null, baseCommit: "b".repeat(40), headCommit: "a".repeat(40),
    totals: { files: files.length, additions: count("additions"), deletions: count("deletions") }, files, attributes: "", projectRules: null, baseTree: [], headTree: [], ...more,
  };
}

export const flatten = (d: Directory): Directory[] => [d, ...d.directories.flatMap(flatten)];
export const find = (d: Directory, path: string): Directory | undefined => flatten(d).find((x) => x.path === path);

/** Creates a directory with programs that replace the real ones, for use as PATH. */
export function fakePrograms(programs: Record<string, string>): string {
  const directory = mkdtempSync(join(tmpdir(), "adaptive-review-test-"));
  for (const [name, code] of Object.entries(programs)) {
    const file = join(directory, name);
    writeFileSync(file, `#!${process.execPath}\n${code}`);
    chmodSync(file, 0o755);
  }
  return directory;
}

/** A program that answers like `gh` with the recorded Deno pull request and, if given, a rules file in the default branch. */
export const fakeGh = (rules: string | null = null): string => `
const d = JSON.parse(require("node:fs").readFileSync(${JSON.stringify(fileURLToPath(new URL("data/deno-37096.json", import.meta.url)))}, "utf8")), path = process.argv.at(-1), rules = ${JSON.stringify(rules)};
if (path.includes("/contents/.github/") && rules === null) { console.error("gh: Not Found (HTTP 404)"); process.exit(1); }
console.log(path.endsWith("/commits/HEAD") ? "${"d".repeat(40)}" : path.includes("/contents/.github/") ? rules : path.includes("/files?") ? JSON.stringify([d.files]) : path.includes("/contents/") ? d.attributes ?? "" : path.includes("/trees/") ? JSON.stringify(path.includes(d.pull.base.sha) ? d.baseTree : d.headTree) : JSON.stringify(d.pull));`;
