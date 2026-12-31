#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { UserError } from "./errors.ts";
import { loadPullRequest } from "./github.ts";
import { toJson } from "./json.ts";
import { createOverview } from "./overview.ts";
import { readLocalRules, readPersonalRules } from "./own-rules.ts";
import { toPage } from "./page.ts";
import { parseReference } from "./reference.ts";
import { toText } from "./text.ts";
import { visible } from "./visible.ts";

const HELP = `Shows what a GitHub pull request consists of before you read its lines.

Usage: adaptive-review <pull request> [--text | --json | --out <file>] [--rules <file>]

The pull request is one of:
  "github:owner/repository#184"   in quotes, because of the #
  https://github.com/owner/repository/pull/184

Without an option, the overview opens as a page in your browser.
  --text        Print the overview as text
  --json        Print the complete overview as JSON
  --out <file>  Write the page to this file and do not open it. Use this if your
                browser may not read the system's temporary directory
  --rules <file>
                Use this rules file in place of the project's, for example to
                try it out before it is merged
  --help        Show this help
  --version     Show the version

Needs the GitHub command-line tool \`gh\`, signed in with \`gh auth login\`.
`;

async function main(args: string[]): Promise<void> {
  const { values, positionals } = readOptions(args);
  if (values.help) return print(HELP);
  if (values.version) {
    const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
    return print(`${version}\n`);
  }
  if ([values.text, values.json, values.out !== undefined].filter(Boolean).length > 1) throw new UserError("Use only one of --text, --json and --out.", 2);
  if (positionals.length !== 1) throw new UserError(`${positionals.length ? "Name only one pull request." : "Name a pull request."}\n\n${HELP}`, 2);

  const reference = parseReference(positionals[0]!);
  const local = values.rules === undefined ? null : await readLocalRules(values.rules);
  const personal = await readPersonalRules();
  const overview = createOverview(await loadPullRequest(reference, undefined, { projectRules: !local }), { local, personal });
  if (values.json) return print(toJson(overview));
  if (values.text) return print(toText(overview));
  const page = toPage(overview);
  if (values.out !== undefined) {
    const file = resolve(values.out);
    await save(file, page);
    return print(`${file}\n`);
  }
  // Only the user can read this new directory, because the page can describe a private repository.
  const file = join(await mkdtemp(join(tmpdir(), "adaptive-review-")), "overview.html");
  await save(file, page);
  print(`${file}\n`);
  if (!(await open(file))) process.stderr.write("The page could not be opened. Open the file above in a browser.\n");
}

function readOptions(args: string[]) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      options: { text: { type: "boolean" }, json: { type: "boolean" }, out: { type: "string" }, rules: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean" } },
    });
  } catch (error) {
    throw new UserError(`${visible((error as Error).message)}\n\n${HELP}`, 2);
  }
}

async function save(file: string, page: string): Promise<void> {
  try {
    await writeFile(file, page, { mode: 0o600 });
  } catch (error) {
    throw new UserError(`The page could not be written: ${(error as Error).message}`);
  }
}

/** Resolves to false if the browser cannot be started. Does not wait until it is closed. */
function open(file: string): Promise<boolean> {
  const [command, ...args] = process.platform === "darwin" ? ["open", file] : process.platform === "win32" ? ["rundll32", "url.dll,FileProtocolHandler", file] : ["xdg-open", file];
  return new Promise((done) => {
    const child = spawn(command!, args, { detached: true, stdio: "ignore" });
    const timer = setTimeout(() => finish(true), 3000);
    const finish = (opened: boolean) => {
      clearTimeout(timer);
      child.unref();
      done(opened);
    };
    child.on("error", () => finish(false));
    child.on("exit", (code) => finish(code === 0));
  });
}

const print = (text: string): void => void process.stdout.write(text);

// The receiving program may stop reading early, for example `head`.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
});

try {
  await main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof UserError)) throw error;
  process.stderr.write(`${error.message}\n`);
  process.exitCode = error.exitCode;
}
