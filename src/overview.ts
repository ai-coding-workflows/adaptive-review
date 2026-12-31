import { createHash } from "node:crypto";
import { anyPattern, generatedMarks } from "./attributes.ts";
import { classify, stateOf, uncountedSize, type Content, type Entries, type Kind, type Size, type State } from "./classify.ts";
import { safeHtml } from "./description.ts";
import type { PullRequestData, TreeEntry } from "./github.ts";
import { formatReference, pullRequestUrl } from "./reference.ts";
import { matchRules, type MatchedRule, type Origin } from "./rules.ts";
import { fileRules, parseRules, PROJECT_FILE, RulesError, type RulesFile } from "./rules-file.ts";
import { buildTree, openFirst, Project, sum, type Directory, type Sums } from "./tree.ts";

/** Changes when a program that reads the JSON has to change too. */
export const FORMAT_VERSION = 1;

export interface OverviewFile {
  path: string;
  previousPath: string | null;
  state: State;
  additions: number;
  deletions: number;
  content: Content;
  /** Why the file counts as other, or null. */
  kind: Kind | null;
  /** Only for files whose content changed but whose lines cannot be counted. */
  size: Size | null;
  /** Files with matching rules are the required spots. */
  rules: MatchedRule[];
  /** The diff of this file on GitHub. */
  url: string;
}

export interface Part {
  files: number;
  lines: number;
}

export interface Move {
  from: string;
  to: string;
  /** New paths of the moved files. */
  files: string[];
}

/** A rules file that was used, or that should have been. */
export interface RuleSource {
  origin: Exclude<Origin, "built-in">;
  /** The path in the project or on the computer. */
  file: string;
  /** Only for the project's file: the commit it was read from. */
  commit: string | null;
  url: string | null;
  /** Why none of its rules apply, or null. */
  problem: string | null;
}

export interface Area {
  /** Null for the files that belong to no area. */
  name: string | null;
  sums: Sums;
  /** Paths of its changed files. */
  files: string[];
}

/** Rules files from the reviewer's computer. */
export interface OwnRules {
  personal?: { file: string; rules: RulesFile } | null;
  /** Used in place of the project's file. */
  local?: { file: string; rules: RulesFile } | null;
}

export interface Overview {
  formatVersion: typeof FORMAT_VERSION;
  pullRequest: { reference: string; url: string; title: string; author: string | null; description: string; descriptionHtml: string | null; baseCommit: string; headCommit: string };
  /** What GitHub did not deliver, or null if everything is there. */
  missing: { files: number; additions: number; deletions: number } | null;
  /** Without the project tree, sizes and unchanged neighbors are unknown. */
  projectTreeComplete: boolean;
  /** How many files the project has before the change, or null if unknown. */
  projectFiles: number | null;
  totals: Sums & { additions: number; deletions: number; sizeBefore: number; sizeAfter: number };
  parts: { source: Part; tests: Part; deleted: Part; other: Part };
  /** Paths of the files to read line by line, largest first. */
  requiredSpots: string[];
  ruleSources: RuleSource[];
  /** Largest first, or null if no areas are defined. */
  areas: Area[] | null;
  moves: Move[];
  tree: { main: Directory; other: Directory | null };
  files: OverviewFile[];
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function createOverview(data: PullRequestData, own: OwnRules = {}): Overview {
  const url = pullRequestUrl(data.reference);
  const complete = data.baseTree !== null && data.headTree !== null;
  const before = complete ? entries(data.baseTree!) : null;
  const after = complete ? entries(data.headTree!) : null;
  const mark = generatedMarks(data.attributes);
  const { sources, used } = ruleFiles(data, own);
  const ownRules = used.map(({ origin, rules }) => fileRules(rules, origin));
  const files = data.files
    .map((f): OverviewFile => {
      const { binary, size } = uncountedSize(f, before, after);
      const { content, kind } = classify(f.path, binary, mark(f.path));
      const { path, previousPath, additions, deletions } = f;
      const changed = { path, previousPath, lines: additions + deletions, content };
      const rules = [...matchRules(changed), ...ownRules.flatMap((match) => match(changed))];
      return { path, previousPath, state: stateOf(f.status), additions, deletions, content, kind, size, rules, url: `${url}/files#diff-${sha256(path)}` };
    })
    .sort((a, b) => compare(a.path, b.path));

  const part = (test: (f: OverviewFile) => boolean): Part => {
    const { files: count, lines } = sum(files.filter(test));
    return { files: count, lines };
  };
  const totals = {
    ...sum(files),
    additions: total(files, (f) => f.additions),
    deletions: total(files, (f) => f.deletions),
    sizeBefore: total(files, (f) => f.size?.before ?? 0),
    sizeAfter: total(files, (f) => f.size?.after ?? 0),
  };
  const missing = {
    files: data.totals.files - files.length,
    additions: data.totals.additions - totals.additions,
    deletions: data.totals.deletions - totals.deletions,
  };

  const code = files.filter((f) => f.content !== "other");
  const other = files.filter((f) => f.content === "other");
  const project = complete ? new Project(data.baseTree!, files) : null;
  const main = buildTree(code.length ? code : other, project);
  openFirst(main);

  return {
    formatVersion: FORMAT_VERSION,
    pullRequest: { reference: formatReference(data.reference), url, title: data.title, author: data.author, description: data.description, descriptionHtml: data.descriptionHtml === null ? null : safeHtml(data.descriptionHtml), baseCommit: data.baseCommit, headCommit: data.headCommit },
    missing: missing.files || missing.additions || missing.deletions ? missing : null,
    projectTreeComplete: complete,
    projectFiles: before ? before.size : null,
    totals,
    parts: {
      source: part((f) => f.state !== "deleted" && f.content === "source"),
      tests: part((f) => f.state !== "deleted" && f.content === "tests"),
      deleted: part((f) => f.state === "deleted"),
      other: part((f) => f.state !== "deleted" && f.content === "other"),
    },
    requiredSpots: files.filter((f) => f.rules.length).sort((a, b) => b.additions + b.deletions - a.additions - a.deletions || compare(a.path, b.path)).map((f) => f.path),
    ruleSources: sources,
    areas: findAreas(files, used.map(({ rules }) => rules)),
    moves: findMoves(files),
    tree: { main, other: code.length && other.length ? buildTree(other, project) : null },
    files,
  };
}

/** The files that apply, in the order in which they define areas. A mistake in the project's file must not block reviewers, who cannot repair it. */
function ruleFiles(data: PullRequestData, { local, personal }: OwnRules): { sources: RuleSource[]; used: { origin: RuleSource["origin"]; rules: RulesFile }[] } {
  const sources: RuleSource[] = [];
  const used: { origin: RuleSource["origin"]; rules: RulesFile }[] = [];
  const add = (origin: "local" | "personal", { file, rules }: { file: string; rules: RulesFile }) => {
    sources.push({ origin, file, commit: null, url: null, problem: null });
    used.push({ origin, rules });
  };
  if (local) add("local", local);
  else if (data.projectRules) {
    const { projectRules: found, reference } = data;
    const source: RuleSource = { origin: "project", file: PROJECT_FILE, commit: null, url: null, problem: null };
    if ("problem" in found) source.problem = found.problem;
    else {
      source.commit = found.commit;
      source.url = `https://github.com/${reference.owner}/${reference.repo}/blob/${found.commit}/${PROJECT_FILE}`;
      try {
        used.push({ origin: "project", rules: parseRules(found.text) });
      } catch (error) {
        if (!(error instanceof RulesError)) throw error;
        source.problem = error.message;
      }
    }
    sources.push(source);
  }
  if (personal) add("personal", personal);
  return { sources, used };
}

/** Only one file defines the areas. A file belongs to the first area that matches, so that the numbers add up. */
function findAreas(files: OverviewFile[], used: RulesFile[]): Area[] | null {
  const areas = used.find((rules) => rules.areas.length)?.areas;
  if (!areas) return null;
  const patterns = areas.map((area) => anyPattern(area.paths));
  const groups = Map.groupBy(files, (f) => patterns.findIndex((matches) => matches(f.path)));
  return [...groups]
    .map(([n, group]) => ({ n, name: areas[n]?.name ?? null, sums: sum(group), files: group.map((f) => f.path) }))
    .sort((a, b) => Number(a.n < 0) - Number(b.n < 0) || b.sums.lines - a.sums.lines || a.n - b.n)
    .map(({ name, sums, files: paths }) => ({ name, sums, files: paths }));
}

const entries = (tree: TreeEntry[]): Entries => new Map(tree.filter((e) => !e.directory).map((e) => [e.path, e]));
const total = (files: OverviewFile[], value: (f: OverviewFile) => number): number => files.reduce((n, f) => n + value(f), 0);
const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

/** Combines files that moved from one directory to the same other one, including everything below. */
function findMoves(files: OverviewFile[]): Move[] {
  const moves = new Map<string, Move>();
  for (const f of files) {
    if (f.state !== "moved" || !f.previousPath) continue;
    const from = f.previousPath.split("/").slice(0, -1);
    const to = f.path.split("/").slice(0, -1);
    if (from.join("/") !== to.join("/")) {
      while (from.length && to.length && from.at(-1) === to.at(-1)) {
        from.pop();
        to.pop();
      }
    }
    const move = { from: from.join("/"), to: to.join("/"), files: [f.path] };
    const key = JSON.stringify([move.from, move.to]);
    const known = moves.get(key);
    if (known) known.files.push(f.path);
    else moves.set(key, move);
  }
  return [...moves.values()].sort((a, b) => b.files.length - a.files.length || compare(a.from, b.from) || compare(a.to, b.to));
}
