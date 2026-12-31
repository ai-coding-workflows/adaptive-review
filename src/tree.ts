import { STATES, type State } from "./classify.ts";
import type { TreeEntry } from "./github.ts";
import type { OverviewFile } from "./overview.ts";

/** The main tree opens directories as long as it shows at most this many rows. */
const FIRST_ROWS = 10;
/** A top-level directory with more than this share opens even beyond the limit. Otherwise one large bar would be all there is to see. */
const MAIN_SHARE = 0.5;
/** Directories with a smaller share of the changed lines start closed. */
const FIRST_SHARE = 0.2;
/** More directories, or more files, in the same place are folded into one row. */
export const VISIBLE_DIRECTORIES = 8;
export const VISIBLE_FILES = 3;

export interface Sums {
  files: number;
  lines: number;
  states: Record<State, { files: number; lines: number }>;
  requiredSpots: number;
  /** Files whose lines cannot be counted, with the bytes they have now, or had if they were deleted. */
  uncounted: { files: number; size: number };
  onlyTests: boolean;
  /** Files that were here before and are now somewhere else. They count in `files` only at their new place. */
  movedAway: number;
}

export interface Neighbors {
  /** The directory these unchanged entries are in. An empty path is the project root. */
  path: string;
  directories: { name: string; files: number }[];
  files: string[];
  /** Changed entries here that only the other tree lists, for example docs next to source files. */
  elsewhere: { name: string; directory: boolean }[];
}

export interface Directory {
  /** An empty path is the project root. */
  path: string;
  sums: Sums;
  /** Whether it is open at first. */
  open: boolean;
  directories: Directory[];
  /** Paths of the changed files directly in this directory. */
  files: string[];
  /** Whether these files are listed right away, if there are enough of them to share a row. */
  filesOpen: boolean;
  unchanged: Neighbors[];
  /** New paths of the files that were directly in this directory before. Files renamed in place are not included. */
  movedAway: string[];
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
export const currentSize = (f: OverviewFile): number => (f.size ? f.size.after || f.size.before : 0);

export function sum(files: OverviewFile[], movedAway = 0): Sums {
  const states = Object.fromEntries(STATES.map((s) => [s, { files: 0, lines: 0 }])) as Sums["states"];
  const sums: Sums = { files: files.length, lines: 0, states, requiredSpots: 0, uncounted: { files: 0, size: 0 }, onlyTests: files.length > 0, movedAway };
  for (const f of files) {
    const lines = f.additions + f.deletions;
    sums.lines += lines;
    states[f.state].files++;
    states[f.state].lines += lines;
    if (f.rules.length) sums.requiredSpots++;
    if (f.size) {
      sums.uncounted.files++;
      sums.uncounted.size += currentSize(f);
    }
    if (f.content !== "tests") sums.onlyTests = false;
  }
  return sums;
}

export const parentOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf("/")));
const below = (path: string, directory: string): boolean => !directory || path.startsWith(`${directory}/`);

/** A file at its place, or at the place it has left. */
interface Member {
  path: string;
  file: OverviewFile;
  left: boolean;
}

/** Arranges files in the directories they belong to, largest first. Moved files also mark the place they have left. */
export function buildTree(files: OverviewFile[], project: Project | null): Directory {
  const build = (depth: number, path: string, members: Member[], shares: string[]): Directory => {
    const direct: OverviewFile[] = [];
    const left: OverviewFile[] = [];
    const inner = new Map<string, Member[]>();
    for (const m of members) {
      const parts = m.path.split("/");
      if (parts.length === depth + 1) (m.left ? left : direct).push(m.file);
      else {
        const name = parts[depth]!;
        const list = inner.get(name);
        if (list) list.push(m);
        else inner.set(name, [m]);
      }
    }
    const inside = (name: string) => (path ? `${path}/${name}` : name);
    // A directory whose only change is one subdirectory shares its row with it.
    if (path && !direct.length && !left.length && inner.size === 1) {
      const [name, list] = [...inner][0]!;
      return build(depth + 1, inside(name), list, [...shares, path]);
    }
    direct.sort((a, b) => b.additions + b.deletions - a.additions - a.deletions || currentSize(b) - currentSize(a) || compare(a.path, b.path));
    const directories = [...inner].map(([name, list]) => build(depth + 1, inside(name), list, []));
    directories.sort((a, b) => b.sums.lines - a.sums.lines || b.sums.uncounted.size - a.sums.uncounted.size || compare(a.path, b.path));
    const unchanged = project ? [...shares, path].flatMap((p) => project.neighbors(p, listed) ?? []) : [];
    left.sort((a, b) => compare(a.previousPath!, b.previousPath!));
    const here = members.filter((m) => !m.left).map((m) => m.file);
    const sums = sum(here, members.filter((m) => m.left && !below(m.file.path, path)).length);
    return { path, sums, open: false, directories, files: direct.map((f) => f.path), filesOpen: !directories.length, unchanged, movedAway: left.map((f) => f.path) };
  };
  const members = files.flatMap((file): Member[] => {
    const here = { path: file.path, file, left: false };
    const old = file.state === "moved" ? file.previousPath : null;
    return old && parentOf(old) !== parentOf(file.path) ? [here, { path: old, file, left: true }] : [here];
  });
  const listed = new Set(members.flatMap((m) => [m.path, ...ancestors(m.path)]));
  return build(0, "", members, []);
}

const folded = (files: string[]): number => (files.length > VISIBLE_FILES ? 1 : files.length);
const rows = (d: Directory): number => Math.min(d.directories.length, VISIBLE_DIRECTORIES + 1) + folded(d.files) + folded(d.movedAway);

/** Opens the largest directories while the first view stays small. */
export function openFirst(root: Directory): void {
  const open = (d: Directory) => {
    d.open = true;
    d.filesOpen &&= shown + d.files.length <= FIRST_ROWS;
    if (d.filesOpen && d.files.length > VISIBLE_FILES) shown += d.files.length;
  };
  let shown = rows(root);
  open(root);
  const candidates = root.directories.slice(0, VISIBLE_DIRECTORIES);
  const openRow = (d: Directory) => {
    shown += rows(d);
    open(d);
    candidates.push(...d.directories.slice(0, VISIBLE_DIRECTORIES));
  };
  const main = candidates.find((d) => d.sums.lines > MAIN_SHARE * root.sums.lines);
  if (main) openRow(main);
  while (true) {
    const fitting = candidates.filter((d) => !d.open && d.sums.lines >= FIRST_SHARE * root.sums.lines && shown + rows(d) <= FIRST_ROWS);
    const next = fitting.reduce<Directory | null>((best, d) => (best && best.sums.lines >= d.sums.lines ? best : d), null);
    if (!next) return;
    openRow(next);
  }
}

/** The project before the change, to show what is next to the changed files. */
export class Project {
  readonly #children = new Map<string, { directories: string[]; files: string[] }>();
  readonly #fileCount = new Map<string, number>();
  /** Changed entries by their directory, and whether each one is a directory itself. */
  readonly #touched = new Map<string, Map<string, boolean>>();

  constructor(entries: TreeEntry[], changed: { path: string; previousPath: string | null }[]) {
    for (const entry of entries) {
      const cut = entry.path.lastIndexOf("/");
      const parent = cut < 0 ? "" : entry.path.slice(0, cut);
      let children = this.#children.get(parent);
      if (!children) this.#children.set(parent, (children = { directories: [], files: [] }));
      children[entry.directory ? "directories" : "files"].push(entry.path);
      if (!entry.directory) for (const p of ancestors(entry.path)) this.#fileCount.set(p, (this.#fileCount.get(p) ?? 0) + 1);
    }
    for (const f of changed) {
      for (const path of f.previousPath ? [f.path, f.previousPath] : [f.path]) {
        for (const p of [...ancestors(path), path]) {
          const parent = parentOf(p);
          if (!this.#touched.has(parent)) this.#touched.set(parent, new Map());
          this.#touched.get(parent)!.set(p, p !== path);
        }
      }
    }
  }

  /** Returns null if nothing unchanged is there, or if the directory is new. */
  neighbors(path: string, listed: Set<string>): Neighbors | null {
    const children = this.#children.get(path);
    if (!children) return null;
    const touched = this.#touched.get(path);
    const name = (p: string) => p.slice(p.lastIndexOf("/") + 1);
    const unchanged = (paths: string[]) => paths.filter((p) => !touched?.has(p)).sort(compare);
    const directories = unchanged(children.directories).map((p) => ({ name: name(p), files: this.#fileCount.get(p) ?? 0 }));
    const files = unchanged(children.files).map(name);
    const elsewhere = [...(touched ?? [])].filter(([p]) => !listed.has(p)).map(([p, directory]) => ({ name: name(p), directory })).sort((a, b) => compare(a.name, b.name));
    return directories.length || files.length ? { path, directories, files, elsewhere } : null;
  }
}

function ancestors(path: string): string[] {
  const out: string[] = [];
  for (let i = path.indexOf("/"); i >= 0; i = path.indexOf("/", i + 1)) out.push(path.slice(0, i));
  return out;
}
