import { STATES, type State } from "./classify.ts";
import type { Overview, OverviewFile } from "./overview.ts";
import type { MatchedRule } from "./rules.ts";
import { parentOf, sum, VISIBLE_DIRECTORIES, VISIBLE_FILES, type Directory, type Sums } from "./tree.ts";
import { visible } from "./visible.ts";

/** What the page and the text version have in common: which rows there are and how things are called. */

export const number = (n: number): string => n.toLocaleString("en-US");
export const count = (n: number, one: string, many = `${one}s`): string => `${number(n)} ${n === 1 ? one : many}`;

export function bytes(n: number): string {
  for (const [unit, step] of [["GB", 1e9], ["MB", 1e6], ["KB", 1e3]] as const) {
    // From 999,500 bytes on, the rounded value reaches the next unit.
    if (n >= step * 0.9995) {
      const value = n / step;
      return `${value.toLocaleString("en-US", { maximumFractionDigits: value < 9.95 ? 1 : 0, minimumFractionDigits: value < 9.95 ? 1 : 0 })} ${unit}`;
    }
  }
  return count(n, "byte");
}

export const usedStates = (sums: Sums): State[] => STATES.filter((s) => sums.states[s].files);
export const stateWords = (sums: Sums): string => usedStates(sums).map((s) => `${number(sums.states[s].files)} ${s}`).concat(sums.movedAway ? `${number(sums.movedAway)} moved away` : []).join(", ");

/** The other end of a move, seen from the first path: only the part that differs. */
export function otherPlace(from: string, to: string): string {
  const [own, other] = [parentOf(from), parentOf(to)];
  const [oldName, newName] = [from, to].map((p) => p.slice(p.lastIndexOf("/") + 1));
  const name = oldName === newName ? "" : newName!;
  if (own === other) return visible(name);
  if (!other) return name ? visible(name) : "the project root";
  const [a, b] = [own.split("/"), other.split("/")];
  let same = 0;
  while (same < b.length - 1 && a[same] === b[same]) same++;
  return visible(`${b.slice(same).join("/")}/${name}`);
}

/** Where a moved file came from. */
export const cameFrom = (f: OverviewFile): string => (parentOf(f.previousPath!) === parentOf(f.path) ? "renamed, was " : "moved from ") + otherPlace(f.path, f.previousPath!);
export const wentTo = (f: OverviewFile): string => `moved to ${otherPlace(f.previousPath!, f.path)}`;

const sizeBefore = (f: OverviewFile): string => (f.size && (f.state === "changed" || f.state === "moved") ? `was ${bytes(f.size.before)}` : "");
/** What the state alone does not say: where a file came from, and its previous size if only that can be compared. */
export const fileNote = (f: OverviewFile): string => [f.state === "moved" && f.previousPath ? cameFrom(f) : "", sizeBefore(f)].filter(Boolean).join(", ");
/** The state of a single file in words. */
export const fileWords = (f: OverviewFile): string => [f.state === "moved" && f.previousPath ? cameFrom(f) : f.state, sizeBefore(f)].filter(Boolean).join(", ");

/** For the list of required spots, for example "changed file, 7 changed lines". */
export const spotWords = (f: OverviewFile): string => `${f.state} file, ${count(f.additions + f.deletions, "changed line")}`;

export type Row =
  | { type: "directory"; name: string; directory: Directory }
  | { type: "smaller"; name: string; directories: Directory[]; files: OverviewFile[]; movedAway: OverviewFile[] }
  | { type: "files"; name: string; open: boolean; files: OverviewFile[] }
  | { type: "file"; name: string; file: OverviewFile }
  /** Files that have left this place. */
  | { type: "away"; name: string; files: OverviewFile[] }
  | { type: "awayFile"; name: string; file: OverviewFile };

export const lookup = (o: Overview): Map<string, OverviewFile> => new Map(o.files.map((f) => [f.path, f]));

/** The rows directly inside a directory. */
export function rowsIn(parent: Directory, files: Map<string, OverviewFile>): Row[] {
  const rows = parent.directories.slice(0, VISIBLE_DIRECTORIES).map((d) => directoryRow(parent.path, d));
  const smaller = parent.directories.slice(VISIBLE_DIRECTORIES);
  if (smaller.length) {
    const below = smaller.flatMap(filesBelow).map((p) => files.get(p)!);
    const inside = new Set(below);
    const movedAway = smaller.flatMap(leftBelow).map((p) => files.get(p)!).filter((f) => !inside.has(f));
    rows.push({ type: "smaller", name: count(smaller.length, "smaller directory", "smaller directories"), directories: smaller, files: below, movedAway });
  }
  const direct = parent.files.map((p) => files.get(p)!);
  if (direct.length > VISIBLE_FILES) {
    rows.push({ type: "files", name: `${count(direct.length, "file")}${parent.directories.length ? " directly here" : ""}`, open: parent.filesOpen, files: direct });
  } else rows.push(...direct.map(fileRow));
  const left = parent.movedAway.map((p) => files.get(p)!);
  if (left.length > VISIBLE_FILES) rows.push({ type: "away", name: `${count(left.length, "file")} moved away`, files: left });
  else rows.push(...left.map(awayRow));
  return rows;
}

export const directoryRow = (parent: string, d: Directory): Row => ({ type: "directory", name: `${visible(d.path.slice(parent ? parent.length + 1 : 0))}/`, directory: d });
export const fileRow = (file: OverviewFile): Row => ({ type: "file", name: visible(file.path.slice(file.path.lastIndexOf("/") + 1)), file });
export const awayRow = (file: OverviewFile): Row => ({ type: "awayFile", name: visible(file.previousPath!.slice(file.previousPath!.lastIndexOf("/") + 1)), file });
export const leftBelow = (d: Directory): string[] => [...d.movedAway, ...d.directories.flatMap(leftBelow)];
const filesBelow = (d: Directory): string[] => [...d.files, ...d.directories.flatMap(filesBelow)];

/** The changed files a row stands for. Files that have left are counted at their new place. */
export function rowFiles(row: Row, files: Map<string, OverviewFile>): OverviewFile[] {
  if (row.type === "directory") return filesBelow(row.directory).map((p) => files.get(p)!);
  if (row.type === "file") return [row.file];
  return row.type === "away" || row.type === "awayFile" ? [] : row.files;
}

export function rowSums(row: Row): Sums {
  if (row.type === "directory") return row.directory.sums;
  if (row.type === "file") return sum([row.file]);
  if (row.type === "awayFile") return sum([], 1);
  return row.type === "away" ? sum([], row.files.length) : sum(row.files, row.type === "smaller" ? row.movedAway.length : 0);
}

export interface Category {
  title: string;
  note: string;
  directory: Directory;
  main: boolean;
}

export function categories(o: Overview): Category[] {
  const kinds = { docs: 0, assets: 0, generated: 0 };
  for (const { kind } of o.files) {
    if (kind) kinds[kind === "documentation" || kind === "translation" ? "docs" : kind === "asset" || kind === "binary" ? "assets" : "generated"]++;
  }
  const note = Object.entries(kinds).filter(([, n]) => n).map(([name, n]) => `${number(n)} ${name}`).join(", ");
  const others = { title: "Docs, assets, generated", note };
  if (!o.tree.other && note) return [{ ...others, directory: o.tree.main, main: true }];
  const out: Category[] = [{ title: "Source and tests", note: count(o.tree.main.sums.files, "file"), directory: o.tree.main, main: true }];
  if (o.tree.other) out.push({ ...others, directory: o.tree.other, main: false });
  return out;
}

/** The changed lines by what they are in. */
export const parts = ({ parts: p }: Overview): [name: string, lines: number][] => [
  ["source", p.source.lines], ["tests", p.tests.lines], ["in deleted files", p.deleted.lines], ["docs, assets, generated", p.other.lines],
];

/** Belongs to the new files, because they have to be read as a whole. */
export const newShare = ({ totals }: Overview): string => (totals.states.new.lines ? ` (${percent(totals.states.new.lines, totals.lines)} of the lines)` : "");

export function growth({ totals }: Overview): string {
  const grown = totals.sizeAfter - totals.sizeBefore;
  if (!totals.sizeBefore) return "all new";
  return grown ? `${bytes(Math.abs(grown))} ${grown > 0 ? "more" : "less"} than before` : "same size as before";
}

/** How much of the existing project the change touches. */
export function reach(o: Overview): string | null {
  const touched = o.totals.files - o.totals.states.new.files;
  return o.projectFiles && !o.missing ? `Touches ${number(touched)} of ${count(o.projectFiles, "existing project file")}` : null;
}

/** The facts at the top: files with their states, lines with their parts, and sizes. */
export function facts(o: Overview): { files: string; lines: string; sizes: string | null } {
  const { totals } = o;
  const share = newShare(o);
  const files = `${count(totals.files, "file")}: ${stateWords(totals).replace(" new", ` new${share}`)}`;
  const list = parts(o).filter(([, n]) => n).map(([name, n]) => `${number(n)} ${name}`).join(" · ");
  const lines = `${count(totals.lines, "changed line")}${list ? `: ${list}` : ""}`;
  const sizes = totals.uncounted.files ? `${count(totals.uncounted.files, "file")} without countable lines: ${bytes(totals.uncounted.size)}, ${growth(o)}` : null;
  return { files: totals.files ? files : "No changed files", lines, sizes };
}

function percent(part: number, whole: number): string {
  const value = Math.round((100 * part) / whole);
  if (value === 0) return "less than 1 %";
  return value === 100 && part < whole ? "more than 99 %" : `${value} %`;
}

export function warnings(o: Overview): string[] {
  const out: string[] = [];
  if (o.missing) {
    const { files, additions, deletions } = o.missing;
    out.push(`This overview is incomplete. GitHub did not deliver ${count(files, "file")} with ${number(additions)} added and ${count(deletions, "deleted line")}. All numbers below leave them out.`);
  }
  if (!o.projectTreeComplete) out.push("GitHub did not deliver the complete project. File sizes and unchanged neighbors are missing.");
  for (const { origin, file, problem } of o.ruleSources) if (problem) out.push(`The ${origin} rules in ${visible(file)} do not apply. ${problem}`);
  return out;
}

/** Says which rules files apply. The commit only exists for the project's file. */
export const sourceWords = (o: Overview): { text: string; url: string | null }[] =>
  o.ruleSources.filter((s) => !s.problem).map(({ origin, file, commit, url }) => {
    if (origin === "project") return { text: `Project rules from the default branch at commit ${commit!.slice(0, 10)}`, url };
    return { text: origin === "local" ? `Local rules from ${visible(file)}, in place of the project's rules` : `Personal rules from ${visible(file)}`, url };
  });

const ORIGINS = { "built-in": "", project: "project rule", personal: "personal rule", local: "local rule" };
export const originWords = (rule: MatchedRule): string => ORIGINS[rule.origin];
export const ruleName = (rule: MatchedRule): string => `${visible(rule.name)}${rule.origin === "built-in" ? "" : ` (${originWords(rule)})`}`;

export const areaName = (name: string | null): string => (name === null ? "Everything else" : visible(name));

export const noSpots = (o: Overview): { title: string; text: string } => ({
  title: o.ruleSources.some((s) => !s.problem) ? "No rule matched" : "No built-in rule matched",
  text: "This does not mean there is nothing to check. The rules only know a few critical areas.",
});
export const SPOTS_TITLE = "Read these line by line";
