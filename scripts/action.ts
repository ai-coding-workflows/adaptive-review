/** Creates the page and the summary for the GitHub Action in `action.yml`. */
import { appendFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { escape } from "../src/description.ts";
import { UserError } from "../src/errors.ts";
import { loadPullRequest } from "../src/github.ts";
import { createOverview } from "../src/overview.ts";
import { toPage } from "../src/page.ts";
import { parseReference } from "../src/reference.ts";
import { toText } from "../src/text.ts";

/** GitHub rejects a summary above 1 MiB. The link to the page needs some room as well. */
const LIMIT = 1_000_000;

/** The text overview as HTML that GitHub shows unchanged. Only addresses on a line of their own become links. */
export function toSummary(text: string, limit = LIMIT): string {
  const lines: string[] = [];
  let size = 0;
  for (const line of text.trimEnd().split("\n")) {
    const own = escape(line).replace(/^( *)(https:\/\/github\.com\/[\w./#-]+)$/, '$1<a href="$2">$2</a>');
    size += Buffer.byteLength(own) + 1;
    if (size > limit) {
      lines.push("", "Shortened, because GitHub limits the size of this summary. The command adaptive-review shows all of it.");
      break;
    }
    lines.push(own);
  }
  return `<pre>\n${lines.join("\n")}\n</pre>\n`;
}

async function main(): Promise<void> {
  const { PULL_REQUEST, RUNNER_TEMP, GITHUB_OUTPUT } = process.env;
  if (!RUNNER_TEMP || !GITHUB_OUTPUT) throw new UserError("This script only runs in GitHub Actions. Use `adaptive-review` instead.");
  if (!PULL_REQUEST) throw new UserError("This workflow was not started by a pull request. Use the event `pull_request`, or name one with the input `pull-request`.");
  const reference = parseReference(PULL_REQUEST);
  const overview = createOverview(await loadPullRequest(reference));
  const directory = mkdtempSync(join(RUNNER_TEMP, "adaptive-review-"));
  const page = join(directory, `adaptive-review-${reference.number}.html`);
  const summary = join(directory, "summary.md");
  writeFileSync(page, toPage(overview));
  writeFileSync(summary, toSummary(toText(overview)));
  appendFileSync(GITHUB_OUTPUT, `page=${page}\nsummary=${summary}\n`);
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    // The form of an error message that GitHub shows at the top of the run.
    console.log(`::error title=Adaptive Review::${error.message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}`);
    process.exitCode = 1;
  }
}
