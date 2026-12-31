import { STATES, type State } from "./classify.ts";
import { escape } from "./description.ts";
import type { Overview, OverviewFile } from "./overview.ts";
import { STYLE, THEME_STYLE, THEME_SWITCH } from "./style.ts";
import { parentOf, type Directory, type Neighbors, type Sums } from "./tree.ts";
import { visible, visibleLines } from "./visible.ts";
import { areaName, awayRow, bytes, cameFrom, categories, count, directoryRow, fileNote, fileRow, growth, leftBelow, lookup, newShare, noSpots, number, originWords, parts, reach, rowFiles, rowsIn, rowSums, ruleName, sourceWords, SPOTS_TITLE, spotWords, usedStates, warnings, wentTo, type Row } from "./wording.ts";

/** A full bar stands for at least this many lines, so that small pull requests look small. */
const FULL_BAR = 500;
/** The ruler at the top reaches from 1 to 10^6 lines. */
const RULER = 6;
/** Beyond this number of moved files, or of required spots, pointing at one no longer highlights its other places. */
const HIGHLIGHTS = 200;

/** A state of files, or the place that moved files have left. */
type Mark = State | "away";
/** Each mark has its own column, so that the numbers can be compared from top to bottom. */
const SYMBOLS: Record<Mark, string> = { new: "+", changed: "Δ", moved: "→", deleted: "−", away: "↗" };
const WORDS: Record<Mark, string> = { new: "new", changed: "changed", moved: "moved", deleted: "deleted", away: "moved away" };
const HEADINGS: Record<Mark, string> = { new: "New files", changed: "Changed files", moved: "Files moved here", deleted: "Deleted files", away: "Files moved away from here" };

/** Beyond the place of any other row. */
const LAST = 9_999_999;
/** Sorts like most editors do, so that the tree looks familiar. */
const NAMES = new Intl.Collator("en", { numeric: true });

const POLICY = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

/** Whether the file came from another directory. A file renamed in place has only one row. */
const hasLeft = (f: OverviewFile): boolean => f.state === "moved" && f.previousPath !== null && parentOf(f.path) !== parentOf(f.previousPath);
/** Every text from the pull request goes through here. */
const foreign = (text: string): string => escape(visible(text));

export function toPage(o: Overview): string {
  const files = lookup(o);
  const ids = new Map(o.files.map((f, n) => [f.path, n]));
  const id = (f: OverviewFile): number => ids.get(f.path)!;
  const pairs = o.files.filter(hasLeft);
  const highlighted = new Set(pairs.slice(0, HIGHLIGHTS));
  const marked = o.requiredSpots.slice(0, HIGHLIGHTS).map((path) => files.get(path)!);
  const markOf = (f: OverviewFile): string => (marked.includes(f) ? ` r${id(f)}` : "");
  const { pullRequest } = o;
  // Only what occurs in this pull request gets a column.
  const marks: Mark[] = [...usedStates(o.totals), ...(pairs.length ? ["away" as const] : [])];
  const project = `${pullRequest.url.replace(/\/pull\/\d+$/, "")}/tree/${pullRequest.baseCommit}/`;

  const page = [
    `<!doctype html>`,
    `<html lang="en">`,
    `<meta charset="utf-8">`,
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`,
    `<meta name="viewport" content="width=device-width">`,
    `<meta name="color-scheme" content="light dark">`,
    `<title>${foreign(pullRequest.reference)}</title>`,
    `<style>${STYLE}${THEME_STYLE}${columns()}${highlights()}</style>`,
    `<header>`,
    THEME_SWITCH,
    `<h1>${foreign(pullRequest.title)}</h1>`,
    `<p class="facts"><a href="${escape(pullRequest.url)}" target="_blank" rel="noreferrer">${foreign(pullRequest.reference)}</a> at commit ${foreign(pullRequest.headCommit.slice(0, 10))}</p>`,
    ...warnings(o).map((w) => `<p class="warning"><b>Warning:</b> ${escape(w)}</p>`),
    description(),
    size(),
    `<div class="tools">${legend()}${order()}</div>`,
    `</header>`,
    `<main>`,
    o.files.length ? `<div class="row head" aria-hidden="true"><span></span><span></span><span class="n" title="Added plus deleted lines, as GitHub counts them. A modified line counts as one of each. Files without lines, such as images, show their size.">lines</span><span class="marks">${marks.map((m) => `<b class="${m}" title="${HEADINGS[m]}">${SYMBOLS[m]}</b>`).join("")}</span></div>` : "",
    areas(),
    ...categories(o).map((c) => {
      const scale = Math.max(FULL_BAR, ...rowsIn(c.directory, files).map((row) => rowSums(row).lines));
      const root = directoryRow("", c.directory);
      const middle = c.directory.sums.lines ? `<span class="scale">full bar = ${number(scale)} lines</span>` : `<span class="scale"></span>`;
      const own = row(`<h2>${c.title}</h2> <small>${escape(c.note)}</small>`, c.directory.sums, middle, cells(c.directory.sums), "", true);
      return details(own, 0, contents(c.directory, 0, scale, c.main), c.main, rowFiles(root, files), c.main ? "c-main" : "c-other");
    }),
    `</main>`,
    spots(),
    `</html>`,
  ];
  return `${page.filter(Boolean).join("\n")}\n`;

  function description(): string {
    // Templates contain comments that GitHub does not show either.
    const text = pullRequest.description.replace(/<!--[\s\S]*?(?:-->|$)/g, "").replace(/(\r?\n[ \t]*){3,}/g, "\n\n").trim();
    if (!text) return `<p class="facts">The author wrote no description.</p>`;
    const inner = pullRequest.descriptionHtml ? `<div tabindex="0">${pullRequest.descriptionHtml}</div>` : `<div class="plain" tabindex="0">${visibleLines(text).map(escape).join("\n")}</div>`;
    return `<details class="more about"><summary>${pullRequest.author ? `Description by ${foreign(pullRequest.author)}` : "Author's description"}</summary>${inner}</details>`;
  }

  /** The size on a fixed scale, which is the same for every pull request, and what the lines are in. */
  function size(): string {
    const { files: n, lines, uncounted } = o.totals;
    if (!n) return `<p class="facts">No changed files</p>`;
    const at = Math.min(100, (100 * Math.log10(Math.max(1, lines))) / RULER).toFixed(1);
    const ticks = ["1", "10", "100", "1K", "10K", "100K", "1M"].map((t) => `<span>${t}</span>`).join("");
    const tiles = parts(o).filter(([name, amount]) => amount || name === "source" || name === "tests").map(([name, amount]) => `<div><dt>${name}</dt><dd>${number(amount)}</dd></div>`);
    if (uncounted.files) tiles.push(`<div><dt>${count(uncounted.files, "file")} without lines</dt><dd>${bytes(uncounted.size)}</dd><dd class="note">${escape(growth(o))}</dd></div>`);
    const touched = reach(o);
    const sources = sourceWords(o).map(({ text, url }) => `<p class="facts">${url ? `<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(text)}</a>` : escape(text)}</p>`).join("");
    return [
      `<section class="measure"><div class="total"><p><b>${number(lines)}</b> changed ${lines === 1 ? "line" : "lines"} in <b>${count(n, "file")}</b></p>`,
      `<div class="ruler${lines > 10 ** RULER ? " beyond" : ""}" aria-hidden="true"><div><i style="width:${at}%"></i></div><p>${ticks}</p></div>`,
      `${touched ? `<p class="facts">${escape(touched)}</p>` : ""}${sources}</div>`,
      `<dl>${tiles.join("")}</dl></section>`,
    ].join("\n");
  }

  /** One row for each area, on top of the tree and with its columns. */
  function areas(): string {
    if (!o.areas?.length) return "";
    const scale = Math.max(FULL_BAR, ...o.areas.map((a) => a.sums.lines));
    const own = row(`<h2>Areas</h2>`, o.totals, `<span class="scale">full bar = ${number(scale)} lines</span>`, cells({ ...o.totals, movedAway: 0 }), "", true);
    const rows = o.areas.map((a) => withReasons(`<div class="row area" style="--depth:0">${row(escape(areaName(a.name)), a.sums, bar(a.sums, scale), cells(a.sums))}</div>`, a.files.map((p) => files.get(p)!), 0));
    return details(own, 0, `<div class="in">${rows.join("\n")}</div>`, true, o.files, "c-areas");
  }

  /** Two radio buttons, because the page has no scripts. The style sheet reads which one is chosen. */
  function order(): string {
    if (!o.files.length) return "";
    const one = (id: string, label: string, chosen = "") => `<label><input type="radio" name="order" id="${id}"${chosen}><span>${label}</span></label>`;
    return `<fieldset class="order"><legend>Order</legend>${one("by-size", "largest first", " checked")}${one("by-name", "file tree")}</fieldset>`;
  }

  function legend(): string {
    const items = usedStates(o.totals).map((s) => `<span><i class="${s}"></i>${symbol(s)} ${count(o.totals.states[s].files, `${s} file`)}${s === "new" ? newShare(o) : ""}</span>`);
    if (pairs.length) items.push(`<span><i class="away"></i>${symbol("away")} place a file has left</span>`);
    return items.length ? `<p class="legend">${items.join("")}</p>` : "";
  }

  function columns(): string {
    const digits = Math.max(1, ...marks.map((m) => number(m === "away" ? pairs.length : o.totals.states[m].files).length));
    return `:root{--marks:${marks.length};--mark-width:${Math.max(26, 6 + 8 * digits)}px}${marks.map((m, n) => `.marks>.${m}{grid-column:${n + 1}}`).join("")}@media(max-width:900px){${marks.map((m) => `.marks>.${m}::before{content:"${SYMBOLS[m]} "}`).join("")}}\n`;
  }

  /** Pointing at a moved file or a required spot marks its other places, or the closed directory they are in. */
  function highlights(): string {
    const names = [...[...highlighted].map((f) => `.p${id(f)}`), ...marked.map((f) => `.r${id(f)}`)];
    return names.map((c) => `body:has(${c}:hover) ${c},body:has(${c}:hover) details:not([open]):has(${c})>summary.row{background:var(--mark)}`).join("\n");
  }

  /** The rows inside a directory, largest first, then what is unchanged. Each row carries its place in the file tree, so that CSS can sort them. */
  function contents(d: Directory, depth: number, scale: number, inMain: boolean): string {
    const own = d.unchanged.find((n) => n.path === d.path);
    const place = treeOrder(d, own);
    const rows = rowsIn(d, files).map((r) => entry(r, depth, scale, d.path, place, inMain));
    const [unchangedSwitch, unchanged] = neighbors(d, own, depth, place, inMain);
    return `<div class="in">${unchangedSwitch}${rows.join("\n")}${unchanged}</div>`;
  }

  /** The position of every changed and unchanged entry: directories first, then by name. */
  function treeOrder(d: Directory, own: Neighbors | undefined): (key: string) => number {
    const last = (path: string) => path.slice(path.lastIndexOf("/") + 1);
    const inside = (name: string) => (d.path ? `${d.path}/${name}` : name);
    const elsewhere = (directory: boolean) => (own?.elsewhere ?? []).filter((x) => x.directory === directory).map((x) => [inside(x.name), x.name]);
    const directories = [...d.directories.map((x) => [x.path, x.path.slice(d.path ? d.path.length + 1 : 0)]), ...(own?.directories ?? []).map((x) => [inside(x.name), x.name]), ...elsewhere(true)];
    const single = [...d.files.map((p) => [p, last(p)]), ...d.movedAway.map((p) => [`left ${p}`, last(files.get(p)!.previousPath!)]), ...(own?.files ?? []).map((n) => [inside(n), n]), ...elsewhere(false)];
    const sorted = [directories, single].flatMap((list) => list.sort((a, b) => NAMES.compare(a[1]!, b[1]!) || (a[0]! < b[0]! ? -1 : 1)));
    const at = new Map(sorted.map(([key], n) => [key!, n]));
    // Rows that shorten a list keep their members together: after the directories, before the files, and at the end.
    const folds: Record<string, number> = { smaller: directories.length - 0.5, files: directories.length - 0.5, away: sorted.length };
    return (key) => Math.round(2 * (folds[key.replace("fold ", "")] ?? at.get(key)!));
  }

  function entry(r: Row, depth: number, scale: number, parent: string, place: (key: string) => number, inMain: boolean): string {
    const at = (key: string, html: string) => `<div class="e" style="--o:${place(key)}">${html}</div>`;
    if (r.type === "file") return at(r.file.path, fileEntry(r.file, depth, scale));
    if (r.type === "awayFile") return at(`left ${r.file.path}`, awayEntry(r.file, depth));
    const sums = rowSums(r);
    const own = row(escape(r.name), sums, bar(sums, scale), cells(sums, origins(r)));
    const below = rowFiles(r, files);
    if (r.type === "directory") return at(r.directory.path, details(own, depth, contents(r.directory, depth + 1, scale, inMain), r.directory.open, below));
    // These rows only shorten a long list. Their members have the depth they have in the project, and CSS indents them.
    const members = r.type === "smaller" ? r.directories.map((d) => directoryRow(parent, d)) : r.files.map(r.type === "files" ? fileRow : awayRow);
    return `<div class="fold" style="--o:${place(`fold ${r.type}`)}">${details(own, depth, `<div class="in">${members.map((m) => entry(m, depth, scale, parent, place, inMain)).join("\n")}</div>`, r.type === "files" && r.open, below)}</div>`;
  }

  function fileEntry(f: OverviewFile, depth: number, scale: number): string {
    const r = fileRow(f);
    const note = escape(fileNote(f));
    const linked = hasLeft(f) ? note.replace(escape(cameFrom(f)), (m) => `<a href="#a-${id(f)}">${m}</a>`) : note;
    const line = `<div class="row file${pair(f)}${markOf(f)}" style="--depth:${depth}" id="f-${id(f)}"${f.state === "moved" && f.previousPath ? ` title="${foreign(`Was ${f.previousPath}`)}"` : ""}>${row(diffLink(f, r.name), rowSums(r), bar(rowSums(r), scale, WORDS[f.state]), "", linked)}</div>`;
    return withReasons(line, [f], depth);
  }

  /** The place a moved file has left. */
  function awayEntry(f: OverviewFile, depth: number): string {
    const r = awayRow(f);
    const note = `<a href="#f-${id(f)}">${escape(wentTo(f))}</a>`;
    return `<div class="row file gone${pair(f)}" style="--depth:${depth}" id="a-${id(f)}" title="${foreign(`Now ${f.path}`)}">${row(escape(r.name), rowSums(r), bar(rowSums(r), 1, WORDS.away), "", note)}</div>`;
  }

  function pair(f: OverviewFile): string {
    return highlighted.has(f) ? ` p${id(f)}` : "";
  }

  /** Where the moved files of a closed row came from and went to, as a hint when pointing at the numbers. */
  function origins(r: Row): Partial<Record<Mark, string[]>> {
    const came = rowFiles(r, files).filter(hasLeft);
    const inside = r.type === "directory" ? r.directory.path : null;
    const left = r.type === "directory" ? leftBelow(r.directory).map((p) => files.get(p)!).filter((f) => !f.path.startsWith(`${inside}/`)) : [];
    const list = (moved: OverviewFile[], word: string, place: (f: OverviewFile) => string) =>
      [...Map.groupBy(moved, (f) => parentOf(place(f)))].map(([d, group]) => `${count(group.length, "file")} moved ${word} ${d ? `${d}/` : "the project root"}`);
    return { moved: list(came, "from", (f) => f.previousPath!), away: list(left, "to", (f) => f.path) };
  }

  /** The number of files per state, each in its own column. */
  function cells(sums: Sums, hints: Partial<Record<Mark, string[]>> = {}): string {
    const amountOf = (m: Mark) => (m === "away" ? sums.movedAway : sums.states[m].files);
    return marks.filter(amountOf).map((m) => cell(m, amountOf(m), hints[m])).join("");
  }

  /** The symbol stands at the top of the column. The words are for pointing and for screen readers. */
  function cell(m: Mark, n: number, hints: string[] = []): string {
    const shown = hints.length > 8 ? [...hints.slice(0, 7), `and ${hints.length - 7} more`] : hints;
    const label = `${number(n)} ${WORDS[m]}`;
    // Screen readers get the label alone, because they would read all hints with every row.
    return `<span class="${m}" role="img"${shown.length ? ` aria-label="${label}"` : ""} title="${[label, ...shown.map(foreign)].join("&#10;")}">${number(n)}</span>`;
  }

  function symbol(m: Mark): string {
    return `<b class="${m}" aria-hidden="true">${SYMBOLS[m]}</b>`;
  }

  /** The columns of a row: name with a note, bar, amount, states, and space for the required spots and the neighbors. */
  function row(name: string, sums: Sums, middle: string, states: string, note = "", heading = false): string {
    const tests = sums.onlyTests && !heading ? " <small>tests</small>" : "";
    return [
      `<span class="name"><span>${name}${tests}${note ? ` <small class="from">${note}</small>` : ""}</span></span>`,
      middle,
      `<span class="n">${sums.files || heading ? amount(sums, heading) : ""}</span>`,
      `<span class="marks">${states}</span>`,
    ].join("");
  }

  /** For a single file, the bar alone shows the state. Its columns stay empty, so it says the state in words too. */
  function bar(sums: Sums, scale: number, state = ""): string {
    // Moved files show up even without changed lines, because the move itself is the change.
    const bars = STATES.filter((s) => sums.states[s].lines || (sums.states[s].files && (s === "moved" || state))).map((s) => `<i class="${s}" style="width:${((100 * sums.states[s].lines) / scale).toFixed(2)}%"></i>`);
    if (sums.movedAway) bars.push(`<i class="away"></i>`);
    return `<span class="bar" ${state ? `role="img" title="${state}"` : `aria-hidden="true"`}>${bars.join("")}</span>`;
  }

  function details(summary: string, depth: number, inner: string, open: boolean, below: OverviewFile[], kind = ""): string {
    return withReasons(`<details${kind ? ` class="category" id="${kind}"` : ""}${open ? " open" : ""}><summary class="row" style="--depth:${depth}">${summary}</summary>${inner}</details>`, below, depth);
  }

  /** Says how many files below have to be read, and opens to the reasons. Hidden while the directory is open, because the rows inside say it then. */
  function withReasons(own: string, below: OverviewFile[], depth: number): string {
    const found = below.filter((f) => f.rules.length);
    if (!found.length) return own;
    const list = found.map((f) => `<li class="${markOf(f).trim()}">${diffLink(f, visible(f.path))} <small>${escape(f.rules.map((r) => `${ruleName(r)}: ${visible(r.reason)}`).join(" "))}${below.length > 1 ? ` · <a href="#f-${id(f)}">show in the tree</a>` : ""}</small></li>`);
    return `<div class="item">${own}<details class="more why" style="--depth:${depth}"><summary>${number(found.length)} to read</summary><ul>${list.join("")}</ul></details></div>`;
  }

  function spots(): string {
    if (!o.requiredSpots.length) return `<section id="read"><h2>${noSpots(o).title}</h2><p>${noSpots(o).text}</p></section>`;
    const list = o.requiredSpots.map((path) => {
      const f = files.get(path)!;
      const rules = f.rules.map((r) => `<li><b>${foreign(r.name)}.</b> ${foreign(r.reason)}${originWords(r) ? ` <small>${originWords(r)}</small>` : ""}</li>`).join("");
      return `<li class="spot${markOf(f)}">${diffLink(f, visible(path))} <small>${spotWords(f)} · <a href="#f-${id(f)}">show in the tree</a></small><ul>${rules}</ul></li>`;
    });
    return `<section id="read"><h2>${SPOTS_TITLE}</h2><ul class="list">${list.join("\n")}</ul></section>`;
  }

  /** What the project already contains next to the changes. The switch sits at the end of the directory's row, and its rows are hidden until it is open. */
  function neighbors(d: Directory, own: Neighbors | undefined, depth: number, place: (key: string) => number, inMain: boolean): [toggle: string, rows: string] {
    if (!d.unchanged.length) return ["", ""];
    const label = (n: { path: string }) => (n.path ? `${foreign(n.path)}/` : "the project root");
    const total = d.unchanged.reduce((sum, n) => sum + n.directories.length + n.files.length, 0);
    const path = (n: Neighbors, name: string) => (n.path ? `${n.path}/${name}` : name);
    const one = (n: Neighbors, name: string, order: number, count?: number) =>
      `<div class="row plain" style="--depth:${depth};--o:${order}"><span class="name"><span><a href="${escape(project + path(n, name).split("/").map(encode).join("/"))}" target="_blank" rel="noreferrer">${foreign(name)}${count === undefined ? "" : "/"}</a>${count === undefined ? "" : ` <small>${amountOfFiles(count)}</small>`}</span></span></div>`;
    const list = (n: Neighbors, order: (key: string) => number) => [...n.directories.map((x) => one(n, x.name, order(path(n, x.name)), x.files)), ...n.files.map((name) => one(n, name, order(path(n, name)))), ...n.elsewhere.map((x) => other(n, x, order(path(n, x.name))))].join("");
    // Without this row, the tree would seem to lack an entry the reviewer knows.
    const other = (n: Neighbors, x: Neighbors["elsewhere"][number], order: number) => {
      const file = files.get(path(n, x.name));
      const words = `<a href="#${file ? `f-${id(file)}` : inMain ? "c-other" : "c-main"}">changes listed ${inMain ? "below" : "above"}</a>`;
      return `<div class="row plain" style="--depth:${depth};--o:${order}"><span class="name"><span>${foreign(x.name)}${x.directory ? "/" : ""} <small class="from">${words}</small></span></span></div>`;
    };
    const caption = (n: { path: string }) => `<p class="plain caption" style="--depth:${depth};--o:${LAST}">In ${label(n)}</p>`;
    // A row such as "packages/cli/" stands for two directories. What is next to "cli" comes last, under its own caption.
    const outer = d.unchanged.filter((n) => n !== own).map((n) => caption(n) + list(n, () => LAST)).join("");
    return [`<details class="more next" style="--depth:${depth}"><summary>${number(total)} unchanged<span class="hidden"> in ${d.unchanged.map(label).join(" and ")}</span></summary></details>`, (own ? list(own, place) : "") + outer];
  }
}

const amountOfFiles = (n: number): string => count(n, "file");
/** Names can contain halves of surrogate pairs, which cannot be part of an address. */
const encode = (name: string): string => encodeURIComponent(name.toWellFormed());

/** The unit of lines stands above the column. It is only visible here on narrow screens, which have no headings. */
function amount(sums: Sums, heading = false): string {
  const { size } = sums.uncounted;
  if (!size) return number(sums.lines) + (heading ? `<small class="unit"> ${sums.lines === 1 ? "line" : "lines"}</small>` : "");
  if (!sums.lines) return `<small>${bytes(size)}</small>`;
  return `${number(sums.lines)}<small class="unit"> ${sums.lines === 1 ? "line" : "lines"}</small><small class="size">+ ${bytes(size)}</small>`;
}

const diffLink = (f: OverviewFile, name: string): string => `<a href="${escape(f.url)}" target="_blank" rel="noreferrer">${escape(name)}</a>`;
