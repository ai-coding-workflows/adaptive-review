import { createHash } from "node:crypto";
import { generatedMarks } from "./attributes.ts";
import { classify, stateOf, uncountedSize, type Content, type Entries, type Kind, type Size, type State } from "./classify.ts";
import { safeHtml } from "./description.ts";
import type { PullRequestData, TreeEntry } from "./github.ts";
import { formatReference, pullRequestUrl } from "./reference.ts";
import { matchRules, type MatchedRule } from "./rules.ts";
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
  moves: Move[];
  tree: { main: Directory; other: Directory | null };
  files: OverviewFile[];
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function createOverview(data: PullRequestData): Overview {
  const url = pullRequestUrl(data.reference);
  const complete = data.baseTree !== null && data.headTree !== null;
  const before = complete ? entries(data.baseTree!) : null;
  const after = complete ? entries(data.headTree!) : null;
  const mark = generatedMarks(data.attributes);
  const files = data.files
    .map((f): OverviewFile => {
      const { binary, size } = uncountedSize(f, before, after);
      const { content, kind } = classify(f.path, binary, mark(f.path));
      const { path, previousPath, additions, deletions } = f;
      const rules = matchRules({ path, previousPath, lines: additions + deletions, content });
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
    moves: findMoves(files),
    tree: { main, other: code.length && other.length ? buildTree(other, project) : null },
    files,
  };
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
