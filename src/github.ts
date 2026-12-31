import { execFile } from "node:child_process";
import { UserError } from "./errors.ts";
import { formatReference, type Reference } from "./reference.ts";
import { PROJECT_FILE } from "./rules-file.ts";
import { visible } from "./visible.ts";

/** Runs `gh` with the given arguments and returns its standard output. */
export type RunGh = (args: string[]) => Promise<string>;

export interface ChangedFile {
  path: string;
  previousPath: string | null;
  status: string;
  additions: number;
  deletions: number;
  /** GitHub leaves the patch out for binary files, but also for very large diffs. */
  hasPatch: boolean;
}

export interface TreeEntry {
  path: string;
  directory: boolean;
  sha: string;
  size: number;
}

export interface PullRequestData {
  reference: Reference;
  title: string;
  /** The GitHub name, or null if the account no longer exists. */
  author: string | null;
  description: string;
  /** The description as GitHub displays it, or null if GitHub does not deliver this form. */
  descriptionHtml: string | null;
  baseCommit: string;
  headCommit: string;
  /** The totals GitHub states for the pull request. The file list can contain less. */
  totals: { files: number; additions: number; deletions: number };
  files: ChangedFile[];
  /** The root `.gitattributes` of the base commit, or an empty string. */
  attributes: string;
  /** The project's rules file in the default branch, null if there is none, or why it could not be loaded. */
  projectRules: { text: string; commit: string } | { problem: string } | null;
  /** The complete project before and after the change, or null if GitHub does not deliver all of it. */
  baseTree: TreeEntry[] | null;
  headTree: TreeEntry[] | null;
}

interface GhPull {
  title: string;
  user?: { login: string } | null;
  body: string | null;
  body_html?: string | null;
  additions: number;
  deletions: number;
  changed_files: number;
  base: { sha: string };
  head: { sha: string };
}
interface GhFile {
  filename: string;
  previous_filename?: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
  contents_url?: string | null;
}
interface GhTree {
  truncated: boolean;
  tree: { path: string; type: string; sha: string; size?: number }[];
}

export class NotFound extends UserError {}

export const runGh: RunGh = (args) =>
  new Promise((resolve, reject) => {
    const env = { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1", NO_COLOR: "1" };
    execFile("gh", args, { env, maxBuffer: 512 * 1024 * 1024, timeout: 120_000 }, (error, stdout, stderr) => {
      if (error) reject(explain(error, stderr));
      else resolve(stdout);
    });
  });

function explain(error: Error & { code?: number | string | null; killed?: boolean }, stderr: string): UserError {
  if (error.code === "ENOENT") {
    return new UserError("The GitHub command-line tool `gh` is not installed. Install it from https://cli.github.com and sign in with `gh auth login`.");
  }
  if (error.code === 4 || /HTTP 401/.test(stderr)) {
    return new UserError("You are not signed in to GitHub. Sign in with `gh auth login` and try again.");
  }
  if (/rate limit/i.test(stderr) || /HTTP 429/.test(stderr)) {
    return new UserError("GitHub's request limit is reached. Wait a while and try again. `gh api rate_limit` shows when the limit resets.");
  }
  if (/HTTP 404/.test(stderr)) return new NotFound("Not found on GitHub.");
  if (error.killed || /error connecting|dial tcp|no such host|timeout|timed out|connection (refused|reset)|network is unreachable|TLS handshake/i.test(stderr)) {
    return new UserError("GitHub cannot be reached. Check your network connection and try again.");
  }
  const detail = stderr.split("\n").find((line) => line.trim()) ?? error.message;
  return new UserError(`GitHub did not answer as expected: ${visible(detail.trim())}`);
}

const get = (run: RunGh, path: string, ...options: string[]): Promise<string> =>
  run(["api", "--hostname", "github.com", "--method", "GET", ...options, path]);

/** Loads everything the overview needs. Only sends reading requests. */
export async function loadPullRequest(reference: Reference, run: RunGh = runGh, options: { projectRules?: boolean } = {}): Promise<PullRequestData> {
  const repo = `repos/${reference.owner}/${reference.repo}`;
  let state = await loadChanges(repo, reference, run);
  if (!state.consistent) state = await loadChanges(repo, reference, run);
  if (!state.consistent) {
    throw new UserError(`${formatReference(reference)} changed twice while it was being loaded. Try again in a moment.`);
  }
  const { pull, files } = state;
  const [attributes, projectRules, baseTree, headTree] = await Promise.all([
    orWhenMissing(get(run, `${repo}/contents/.gitattributes?ref=${pull.base.sha}`, "-H", "Accept: application/vnd.github.raw+json"), ""),
    options.projectRules === false ? null : loadProjectRules(repo, run),
    loadTree(repo, pull.base.sha, run),
    loadTree(repo, pull.head.sha, run),
  ]);
  return {
    reference,
    title: pull.title,
    author: pull.user?.login ?? null,
    description: pull.body ?? "",
    descriptionHtml: pull.body_html ?? null,
    baseCommit: pull.base.sha,
    headCommit: pull.head.sha,
    totals: { files: pull.changed_files, additions: pull.additions, deletions: pull.deletions },
    files: files.map((f) => ({
      path: f.filename,
      previousPath: f.previous_filename ?? null,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      hasPatch: f.patch !== undefined,
    })),
    attributes,
    projectRules,
    baseTree,
    headTree,
  };
}

async function loadChanges(repo: string, reference: Reference, run: RunGh) {
  const path = `${repo}/pulls/${reference.number}`;
  let pull: GhPull;
  try {
    pull = JSON.parse(await get(run, path, "-H", "Accept: application/vnd.github.full+json")) as GhPull;
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    throw new UserError(`${formatReference(reference)} was not found. Either it does not exist, or your GitHub account has no access to it. GitHub does not say which.`);
  }
  const pages = JSON.parse(await get(run, `${path}/files?per_page=100`, "--paginate", "--slurp")) as GhFile[][];
  const files = pages.flat();
  // The address of each remaining file names the commit the list was made for.
  const consistent = files.every((f) => {
    const commit = f.status === "removed" ? null : /[?&]ref=([0-9a-f]{40,64})/.exec(f.contents_url ?? "")?.[1];
    return !commit || commit === pull.head.sha;
  });
  return { pull, files, consistent };
}

/** Never from the pull request or its target branch, because its author could control both. `HEAD` stands for the default branch. */
async function loadProjectRules(repo: string, run: RunGh): Promise<PullRequestData["projectRules"]> {
  try {
    const commit = (await get(run, `${repo}/commits/HEAD`, "-H", "Accept: application/vnd.github.sha")).trim();
    if (!/^[0-9a-f]{40,64}$/.test(commit)) return { problem: "GitHub did not name the newest commit of the default branch." };
    const text = await orWhenMissing(get(run, `${repo}/contents/${PROJECT_FILE}?ref=${commit}`, "-H", "Accept: application/vnd.github.raw+json"), null);
    return text === null ? null : { text, commit };
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    return { problem: error.message };
  }
}

async function loadTree(repo: string, commit: string, run: RunGh): Promise<TreeEntry[] | null> {
  const answer = await orWhenMissing(get(run, `${repo}/git/trees/${commit}?recursive=1`), null);
  if (answer === null) return null;
  const tree = JSON.parse(answer) as GhTree;
  if (tree.truncated) return null;
  return tree.tree.map((e) => ({ path: e.path, directory: e.type === "tree", sha: e.sha, size: e.size ?? 0 }));
}

async function orWhenMissing<T>(answer: Promise<string>, fallback: T): Promise<string | T> {
  try {
    return await answer;
  } catch (error) {
    if (error instanceof NotFound) return fallback;
    throw error;
  }
}
