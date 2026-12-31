import type { Overview } from "./overview.ts";
import { visible } from "./visible.ts";
import { bytes, categories, facts, fileRow, wentTo, reach, fileWords, areaName, lookup, noSpots, number, ruleName, sourceWords, rowsIn, rowSums, SPOTS_TITLE, spotWords, stateWords, warnings, type Row } from "./wording.ts";
import type { Directory, Sums } from "./tree.ts";

const WIDTH = 80;
const NAME = 38;
const AMOUNT = 9;

/** The overview for the terminal: everything the page shows before anything is opened. */
export function toText(o: Overview): string {
  const files = lookup(o);
  const { files: counted, lines, sizes } = facts(o);
  const out = [
    ...wrap(visible(o.pullRequest.title)),
    `${o.pullRequest.reference} at commit ${o.pullRequest.headCommit.slice(0, 10)}`,
    o.pullRequest.url,
    "",
    ...warnings(o).flatMap((w) => [...wrap(`WARNING: ${w}`), ""]),
    ...wrap(counted),
    ...wrap(lines),
    ...(sizes ? wrap(sizes) : []),
    ...wrap(reach(o) ?? "").filter(Boolean),
    ...sourceWords(o).flatMap(({ text }) => wrap(text)),
  ];

  if (o.areas?.length) {
    out.push("", ...line(0, "Areas", o.totals, stateWords(o.totals), true, true));
    for (const { name, sums } of o.areas) out.push(...line(1, areaName(name), sums, stateWords(sums)));
  }

  for (const c of categories(o)) {
    out.push("", ...line(0, c.title, c.directory.sums, [c.main && c.title.startsWith("Source") ? "" : c.note, stateWords(c.directory.sums)].filter(Boolean).join("; "), true, c.main));
    if (c.main) out.push(...tree(c.directory, 1));
  }
  out.push("");

  if (o.requiredSpots.length) {
    out.push(SPOTS_TITLE);
    for (const path of o.requiredSpots) {
      const f = files.get(path)!;
      out.push("", `  ${visible(path)}`, ...wrap(spotWords(f), 4));
      for (const rule of f.rules) out.push(...wrap(`${ruleName(rule)}: ${visible(rule.reason)}`, 4));
      out.push(`    ${f.url}`);
    }
  } else out.push(noSpots(o).title, ...wrap(noSpots(o).text));
  return `${out.join("\n")}\n`;

  function tree(d: Directory, depth: number): string[] {
    return rowsIn(d, files).flatMap((row) => {
      const own = line(depth, row.name, rowSums(row), words(row), false, isOpen(row));
      return [...own, ...inside(row, depth + 1)];
    });
  }

  function words(row: Row): string {
    if (row.type === "file") return fileWords(row.file);
    return row.type === "awayFile" ? wentTo(row.file) : row.type === "away" ? "" : stateWords(rowSums(row));
  }

  function inside(row: Row, depth: number): string[] {
    if (row.type === "directory" && row.directory.open) return tree(row.directory, depth);
    if (row.type === "files" && row.open) return row.files.flatMap((f) => line(depth, fileRow(f).name, rowSums(fileRow(f)), fileWords(f)));
    return [];
  }
}

const isOpen = (row: Row): boolean => (row.type === "directory" && row.directory.open) || (row.type === "files" && row.open);

/** Name, changed lines and words in columns. Words that do not fit continue below in the same column. */
function line(depth: number, name: string, sums: Sums, words: string, heading = false, open = false): string[] {
  const { uncounted, onlyTests, requiredSpots } = sums;
  const label = "  ".repeat(depth) + name;
  const amount = !sums.files && sums.movedAway ? "" : sums.lines || !uncounted.size ? number(sums.lines) : bytes(uncounted.size);
  const more = [
    heading ? "changed lines" : "",
    sums.lines && uncounted.size ? `+ ${bytes(uncounted.size)}` : "",
    words,
    onlyTests && !heading ? "tests" : "",
    // An open row leaves the number to the rows inside it.
    requiredSpots && !open ? `${requiredSpots} TO READ` : "",
  ].filter(Boolean).join("; ");
  const column = NAME + AMOUNT + 3;
  const [first = "", ...rest] = wrap(more, column).map((l) => l.trimStart());
  const start = label.length > NAME ? [label, " ".repeat(NAME)] : [label.padEnd(NAME)];
  start[start.length - 1] += ` ${amount.padStart(AMOUNT)}  ${first}`;
  return [...start, ...rest.map((l) => " ".repeat(column) + l)];
}

function wrap(text: string, indent = 0): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    if (current && indent + current.length + 1 + word.length > WIDTH) {
      lines.push(current);
      current = word;
    } else current = current ? `${current} ${word}` : word;
  }
  return [...lines, current].map((l) => " ".repeat(indent) + l);
}
