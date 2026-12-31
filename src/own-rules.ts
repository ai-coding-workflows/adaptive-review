import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join, sep } from "node:path";
import { UserError } from "./errors.ts";
import { parseRules, RulesError, type RulesFile } from "./rules-file.ts";

/** Where reviewers keep the rules for every pull request they open. */
export function personalFile(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env, home = homedir()): string {
  const { XDG_CONFIG_HOME: xdg, APPDATA } = env;
  // Relative values have to be ignored, as the XDG specification demands.
  const base = platform === "win32" ? APPDATA || join(home, "AppData", "Roaming") : xdg && isAbsolute(xdg) ? xdg : join(home, ".config");
  return join(base, "adaptive-review", "rules.json");
}

export async function readPersonalRules(file = personalFile()): Promise<{ file: string; rules: RulesFile } | null> {
  const found = await read(file, 1, true);
  // The home directory often contains the user's name, and the page may be passed on.
  const home = `${homedir()}${sep}`;
  return found && { ...found, file: file.startsWith(home) ? `~${sep}${file.slice(home.length)}` : file };
}

/** The file named with `--rules`. */
export async function readLocalRules(file: string): Promise<{ file: string; rules: RulesFile }> {
  return { ...(await read(file, 2, false))!, file: basename(file) };
}

async function read(file: string, exitCode: number, mayBeMissing: boolean): Promise<{ file: string; rules: RulesFile } | null> {
  let content: string;
  try {
    content = await readFile(file, "utf8");
  } catch (error) {
    if (mayBeMissing && ["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return null;
    throw new UserError(`The rules file ${file} could not be read: ${(error as Error).message}`, exitCode);
  }
  try {
    return { file, rules: parseRules(content) };
  } catch (error) {
    if (!(error instanceof RulesError)) throw error;
    throw new UserError(`The rules file ${file} has a mistake.\n${error.message}`, exitCode);
  }
}
