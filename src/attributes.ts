/**
 * Reads which files a repository marks as generated in `.gitattributes`.
 * Patterns are foreign input. They are matched step by step and never become regular expressions,
 * so that no pattern can make the tool slow.
 */
export type GeneratedMark = boolean | null;

/** `**` stands for any number of directories. */
type Segment = Token[] | "**";

interface Pattern {
  segments: Segment[];
  anyDirectory: boolean;
}
interface Rule extends Pattern {
  mark: GeneratedMark;
}

type Token = { kind: "char"; char: string } | { kind: "any" } | { kind: "star" } | { kind: "set"; negated: boolean; ranges: [string, string][] } | { kind: "never" };

const MARKS = new Map<string, GeneratedMark>([
  ["linguist-generated", true],
  ["linguist-generated=true", true],
  ["-linguist-generated", false],
  ["linguist-generated=false", false],
  ["!linguist-generated", null],
]);

/** Returns a function that says whether a path is marked as generated, as not generated, or not at all. */
export function generatedMarks(attributes: string): (path: string) => GeneratedMark {
  const rules: Rule[] = [];
  for (const line of attributes.split(/\r?\n/)) {
    const [pattern, rest] = splitLine(line.trim());
    if (!pattern || pattern.startsWith("#") || pattern.startsWith("!") || pattern.startsWith("[attr]")) continue;
    let mark: GeneratedMark | undefined;
    for (const attribute of rest.split(/[ \t]+/)) if (MARKS.has(attribute)) mark = MARKS.get(attribute);
    // As in Git, a pattern for a directory does not apply to the files in it.
    if (mark === undefined || pattern.endsWith("/")) continue;
    rules.push({ ...compile(pattern), mark });
  }
  return (path) => {
    const segments = split(path);
    for (let i = rules.length - 1; i >= 0; i--) {
      const rule = rules[i]!;
      if (matchPath(rule, segments)) return rule.mark;
    }
    return null;
  };
}

/** Returns a function that says whether a path matches one of the patterns. */
export function anyPattern(patterns: string[]): (path: string) => boolean {
  const compiled = patterns.map(compile);
  return (path) => {
    const segments = split(path);
    return compiled.some((pattern) => matchPath(pattern, segments));
  };
}

/** The characters of each part of a path. Many patterns check the same path one after another, so the last one is kept. */
function split(path: string): string[][] {
  if (path !== lastPath) [lastPath, lastSegments] = [path, path.split("/").map((segment) => [...segment])];
  return lastSegments;
}
let lastPath = "";
let lastSegments: string[][] = [[]];

function compile(pattern: string): Pattern {
  const parts = (pattern.startsWith("/") ? pattern.slice(1) : pattern).split("/");
  const segments = parts.map((part): Segment => (part === "**" && parts.length > 1 ? "**" : tokens(part)));
  // `directory/**` means everything inside, so at least one more segment has to follow.
  if (segments.at(-1) === "**") segments.push(tokens("*"));
  return { segments, anyDirectory: !pattern.includes("/") };
}

function splitLine(line: string): [string, string] {
  if (line.startsWith('"')) {
    let pattern = "";
    for (let i = 1; i < line.length; i++) {
      if (line[i] === '"') return [pattern, line.slice(i + 1).trim()];
      if (line[i] === "\\" && (line[i + 1] === '"' || line[i + 1] === "\\")) i++;
      pattern += line[i];
    }
    return ["", ""];
  }
  const end = line.search(/[ \t]/);
  return end < 0 ? [line, ""] : [line.slice(0, end), line.slice(end).trim()];
}

function tokens(segment: string): Token[] {
  const out: Token[] = [];
  const chars = [...segment];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!;
    if (c === "\\") out.push(chars[i + 1] === undefined ? { kind: "never" } : { kind: "char", char: chars[++i]! });
    else if (c === "?") out.push({ kind: "any" });
    else if (c === "*") {
      if (out.at(-1)?.kind !== "star") out.push({ kind: "star" });
    } else if (c === "[") {
      const set = readSet(chars, i);
      out.push(set.token);
      i = set.end;
    } else out.push({ kind: "char", char: c });
  }
  return out;
}

function readSet(chars: string[], start: number): { token: Token; end: number } {
  let i = start + 1;
  const negated = chars[i] === "!" || chars[i] === "^";
  if (negated) i++;
  const ranges: [string, string][] = [];
  for (let first = true; i < chars.length; first = false, i++) {
    if (chars[i] === "]" && !first) return { token: { kind: "set", negated, ranges }, end: i };
    if (chars[i] === "\\" && i + 1 < chars.length) i++;
    const from = chars[i]!;
    if (chars[i + 1] === "-" && chars[i + 2] !== undefined && chars[i + 2] !== "]") {
      ranges.push([from, chars[i + 2]!]);
      i += 2;
    } else ranges.push([from, from]);
  }
  return { token: { kind: "never" }, end: chars.length };
}

function matchesOne(token: Token, char: string): boolean {
  if (token.kind === "char") return token.char === char;
  if (token.kind === "any") return true;
  if (token.kind === "set") return token.negated !== token.ranges.some(([a, b]) => a <= char && char <= b);
  return false;
}

/** Goes back only to the last star, so the effort is at most pattern length times text length. */
function wildcard<P, T>(pattern: P[], text: T[], isStar: (p: P) => boolean, one: (p: P, t: T) => boolean): boolean {
  let p = 0;
  let t = 0;
  let star = -1;
  let from = 0;
  while (t < text.length) {
    if (p < pattern.length && isStar(pattern[p]!)) {
      star = p++;
      from = t;
    } else if (p < pattern.length && one(pattern[p]!, text[t]!)) {
      p++;
      t++;
    } else if (star >= 0) {
      p = star + 1;
      t = ++from;
    } else return false;
  }
  while (p < pattern.length && isStar(pattern[p]!)) p++;
  return p === pattern.length;
}

const isStar = (token: Token): boolean => token.kind === "star";
const matchSegment = (pattern: Token[], text: string[]): boolean => wildcard(pattern, text, isStar, matchesOne);

function matchPath({ segments, anyDirectory }: Pattern, path: string[][]): boolean {
  return wildcard(segments, anyDirectory ? path.slice(-1) : path, (p) => p === "**", (p, text) => p !== "**" && matchSegment(p, text));
}
