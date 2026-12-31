import { UserError } from "./errors.ts";

export interface Reference {
  owner: string;
  repo: string;
  number: number;
}

const OWNER = "[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})";
const REPO = "[A-Za-z0-9._-]{1,100}";
const NUMBER = "[1-9][0-9]{0,9}";
const SHORT = new RegExp(`^github:(${OWNER})/(${REPO})#(${NUMBER})$`);
const ADDRESS = new RegExp(`^https://(?:www\\.)?github\\.com/(${OWNER})/(${REPO})/pull/(${NUMBER})(?:/[^?#]*)?(?:[?#].*)?$`);

/** Accepts only characters GitHub allows in names, because the result becomes part of requests and links. */
export function parseReference(input: string): Reference {
  const match = SHORT.exec(input) ?? ADDRESS.exec(input);
  const [, owner, repo, number] = match ?? [];
  if (!owner || !repo || !number || repo === "." || repo === "..") {
    throw new UserError(
      "This is not a GitHub pull request. Use one of these forms:\n" +
        '  "github:owner/repository#184"\n' +
        "  https://github.com/owner/repository/pull/184",
      2,
    );
  }
  return { owner, repo, number: Number(number) };
}

export const formatReference = (r: Reference): string => `${r.owner}/${r.repo}#${r.number}`;
export const pullRequestUrl = (r: Reference): string => `https://github.com/${r.owner}/${r.repo}/pull/${r.number}`;
