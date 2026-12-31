/**
 * Compares the overview with GitHub's own totals for 100 public pull requests. Only reads from GitHub.
 *   npm run compare
 * The list is chosen once (the most recently updated closed pull requests of each repository) and kept in
 * docs/acceptance/pull-requests.json, so that a repeated run checks the same ones.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { loadPullRequest, runGh } from "../src/github.ts";
import { toJson } from "../src/json.ts";
import { createOverview } from "../src/overview.ts";
import { toPage } from "../src/page.ts";
import { parseReference } from "../src/reference.ts";
import { toText } from "../src/text.ts";
import type { Directory } from "../src/tree.ts";

const REPOSITORIES = [
  "microsoft/vscode", "angular/angular", "facebook/react", "nodejs/node", "django/django", "pandas-dev/pandas", "kubernetes/kubernetes", "hashicorp/terraform",
  "rust-lang/cargo", "astral-sh/ruff", "spring-projects/spring-boot", "elastic/elasticsearch", "ktorio/ktor", "dotnet/aspnetcore", "rails/rails", "symfony/symfony",
  "laravel/framework", "redis/redis", "bitcoin/bitcoin", "opencv/opencv", "apple/swift-nio", "elixir-lang/elixir", "scala/scala3", "flutter/flutter", "grafana/grafana",
];
const PER_REPOSITORY = 4;
const AT_ONCE = 8;
const folder = new URL("../docs/acceptance/", import.meta.url);
const listFile = new URL("pull-requests.json", folder);

interface Entry { reference: string; language: string }

async function inParallel<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async () => { while (next < items.length) { const n = next++; results[n] = await work(items[n]!); } };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return results;
}
const api = async (path: string) => JSON.parse(await runGh(["api", "--hostname", "github.com", "--method", "GET", path])) as unknown;

async function choose(): Promise<Entry[]> {
  const lists = await inParallel(REPOSITORIES, async (repo) => {
    const { language } = (await api(`repos/${repo}`)) as { language: string };
    const pulls = (await api(`repos/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=${PER_REPOSITORY}`)) as { number: number }[];
    return pulls.map((p) => ({ reference: `${repo}#${p.number}`, language }));
  });
  return lists.flat();
}

/** Returns what is wrong, or an empty list. */
function problems(overview: ReturnType<typeof createOverview>, totals: { files: number; additions: number; deletions: number }): string[] {
  const out: string[] = [];
  const { totals: own, parts, tree, files } = overview;
  if (own.files !== totals.files || own.additions !== totals.additions || own.deletions !== totals.deletions) out.push("totals differ from GitHub");
  const all = Object.values(parts);
  if (all.reduce((n, p) => n + p.lines, 0) !== totals.additions + totals.deletions || all.reduce((n, p) => n + p.files, 0) !== totals.files) out.push("parts do not add up");
  const listed = (d: Directory | null): string[] => (d ? [...d.files, ...d.directories.flatMap(listed)] : []);
  const paths = [...listed(tree.main), ...listed(tree.other)].sort();
  if (paths.join("\n") !== files.map((f) => f.path).sort().join("\n")) out.push("tree does not contain every file once");
  if (tree.main.sums.lines + (tree.other?.sums.lines ?? 0) !== own.lines) out.push("tree does not add up");
  const page = toPage(overview);
  const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  if (new Set(ids).size !== ids.length || [...page.matchAll(/href="#([^"]+)"/g)].some((m) => !ids.includes(m[1]))) out.push("broken links in the page");
  if (toText(overview).split("\n").some((line) => line.length > 80 && line.trim().includes(" "))) out.push("text is too wide");
  JSON.parse(toJson(overview));
  return out;
}

const list = existsSync(listFile) ? (JSON.parse(readFileSync(listFile, "utf8")) as Entry[]) : await choose();
writeFileSync(listFile, `[\n${list.map((e) => `  ${JSON.stringify(e)}`).join(",\n")}\n]\n`);

const rows = await inParallel(list, async ({ reference, language }) => {
  try {
    const data = await loadPullRequest(parseReference(`github:${reference}`));
    const overview = createOverview(data);
    const { files, additions, deletions } = data.totals;
    const found = problems(overview, data.totals);
    return { reference, language, files, additions, deletions, spots: overview.requiredSpots.length, trees: overview.projectTreeComplete, result: found.join(", ") || "match" };
  } catch (error) {
    return { reference, language, files: 0, additions: 0, deletions: 0, spots: 0, trees: false, result: `failed: ${(error as Error).message}` };
  }
});

const good = rows.filter((r) => r.result === "match").length;
const languages = [...new Set(rows.map((r) => r.language))].sort();
const n = (x: number) => x.toLocaleString("en-US");
const summary = [
  `${good} of ${rows.length} pull requests match GitHub's totals.`,
  `They come from ${new Set(rows.map((r) => r.reference.split("#")[0])).size} repositories in ${languages.length} main languages: ${languages.join(", ")}.`,
  `They contain ${n(rows.reduce((s, r) => s + r.files, 0))} changed files, at most ${n(Math.max(...rows.map((r) => r.files)))} in one pull request.`,
  `${rows.filter((r) => r.spots).length} have required spots. For ${rows.filter((r) => !r.trees).length}, GitHub did not deliver the complete project tree.`,
];
writeFileSync(new URL("results.md", folder), `# Comparison with GitHub

Created by \`npm run compare\` on ${new Date().toISOString().slice(0, 10)}. For every pull request, the script compares files, added and deleted lines with GitHub's own totals.
It also checks that the parts and the tree add up, that the tree contains every file once, that all links within the page have a target, and that the text fits into 80 columns.

${summary.join("\n")}

The list contains the ${PER_REPOSITORY} most recently updated closed pull requests of each repository at the time it was chosen. It is not representative of all projects.

| Pull request | Language | Files | Added | Deleted | Required spots | Result |
|---|---|---:|---:|---:|---:|---|
${rows.map((r) => `| [${r.reference}](https://github.com/${r.reference.replace("#", "/pull/")}) | ${r.language} | ${n(r.files)} | ${n(r.additions)} | ${n(r.deletions)} | ${r.spots} | ${r.result} |`).join("\n")}
`);
console.log(summary.join("\n"));
for (const r of rows.filter((x) => x.result !== "match")) console.log(r.reference, r.result);
if (good < rows.length) process.exitCode = 1;
