import { anyPattern } from "./attributes.ts";
import type { MatchedRule, Origin } from "./rules.ts";
import { visible } from "./visible.ts";

/** Where a project keeps its rules, in its default branch. */
export const PROJECT_FILE = ".github/adaptive-review.json";

/** These two limits are not part of the schema, which cannot express them. */
const MAX_BYTES = 64 * 1024;
const MAX_PATTERNS = 300;

export interface RulesFile {
  areas: { name: string; paths: string[] }[];
  readLineByLine: { name: string; paths: string[]; reason: string }[];
}

/** Says where in the file a mistake is and what is wrong. */
export class RulesError extends Error {}

type Check<T> = (value: unknown, place: string) => T;

const fail = (place: string, problem: string): never => {
  throw new RulesError(place ? `${place}: ${problem}` : problem);
};

const text = (max: number): Check<string> => (value, place) => {
  if (typeof value !== "string") return fail(place, "has to be a text.");
  if (!/\S/.test(value)) fail(place, "must not be empty.");
  if ([...value].length > max) fail(place, `may have at most ${max} characters.`);
  return value;
};

const pattern: Check<string> = (value, place) => {
  const found = text(200)(value, place);
  const shown = `"${visible(found)}"`;
  if (found.endsWith("/")) fail(place, `${shown} would match nothing. Use "${visible(found)}**" for everything in this directory.`);
  if (found.startsWith("!")) fail(place, `${shown} starts with "!", but patterns cannot exclude paths.`);
  if (found.startsWith("./")) fail(place, `${shown} would match nothing. Leave out the "./".`);
  return found;
};

const list = <T>(item: Check<T>, max: number, min = 0): Check<T[]> => (value, place) => {
  if (!Array.isArray(value)) return fail(place, "has to be a list.");
  if (value.length < min) fail(place, "must not be empty.");
  if (value.length > max) fail(place, `may have at most ${max} entries.`);
  return value.map((entry, n) => item(entry, `${place}[${n}]`));
};

/** An unknown key is a mistake, because a typing error would otherwise switch off a rule without anyone noticing. */
const object = <T extends object>(checks: { [K in keyof T]: Check<T[K]> }, optional = false): Check<T> => (value, place) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return fail(place, "has to be an object.");
  const known = Object.keys(checks);
  for (const key of Object.keys(value)) if (!known.includes(key)) fail(place, `unknown key "${visible(key)}". Known are ${known.join(", ")}.`);
  const out: Partial<T> = {};
  for (const key of known as (keyof T & string)[]) {
    if (Object.hasOwn(value, key)) out[key] = checks[key]((value as Record<string, unknown>)[key], place ? `${place}.${key}` : key);
    else if (!optional) fail(place, `"${key}" is missing.`);
  }
  return out as T;
};

const paths = list(pattern, 100, 1);
const name = text(60);
const FILE = object<RulesFile & { $schema: string }>({
  $schema: (value, place) => (typeof value === "string" ? value : fail(place, "has to be a text.")),
  areas: list(object({ name, paths }), 50),
  readLineByLine: list(object({ name, paths, reason: text(300) }), 200),
}, true);

/** Checks the same as `schema/rules.schema.json`, but with messages for people. */
export function parseRules(content: string): RulesFile {
  if (Buffer.byteLength(content) > MAX_BYTES) fail("", `The file may have at most ${MAX_BYTES / 1024} KB.`);
  let value: unknown;
  try {
    value = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch (error) {
    return fail("", `This is not valid JSON: ${visible((error as Error).message)}`);
  }
  const { areas = [], readLineByLine = [] } = FILE(value, "");
  const patterns = [...areas, ...readLineByLine].reduce((n, entry) => n + entry.paths.length, 0);
  if (patterns > MAX_PATTERNS) fail("", `The file may have at most ${MAX_PATTERNS} path patterns in total.`);
  return { areas, readLineByLine };
}

/** Returns a function that finds the rules of this file that a changed file matches. */
export function fileRules({ readLineByLine }: RulesFile, origin: Origin): (file: { path: string; previousPath: string | null; lines: number }) => MatchedRule[] {
  const rules = readLineByLine.map(({ name, reason, paths }) => ({ matches: anyPattern(paths), result: { name, reason, origin } }));
  return ({ path, previousPath, lines }) =>
    rules.filter(({ matches }) => {
      const now = matches(path);
      if (!previousPath) return now;
      const before = matches(previousPath);
      // A move inside these paths alone changes nothing that has to be read.
      return lines ? now || before : now !== before;
    }).map(({ result }) => result);
}
