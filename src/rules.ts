import type { Content } from "./classify.ts";

/** Where a rule comes from. `local` is the file named with `--rules`. */
export type Origin = "built-in" | "project" | "personal" | "local";

export interface MatchedRule {
  name: string;
  reason: string;
  origin: Origin;
}

interface Rule extends Omit<MatchedRule, "origin"> {
  /** Path rules apply to every file. Word rules apply to source only. */
  path?: RegExp;
  words?: Set<string>;
}

const words = (list: string) => new Set(list.split(" "));

/** Instructions, skills, settings and tools of coding agents, at any depth. Some file systems ignore case, so this does too. */
const AGENTS = new RegExp(
  [
    String.raw`(^|/)\.(claude|claude-plugin|agents?|omp|pi|codex|cursor|gemini|opencode|windsurf|clinerules|roo|kiro|continue|junie|amazonq)/`,
    String.raw`(^|/)(CLAUDE(\.local)?|AGENTS?(\.override)?|GEMINI|SKILL)\.md$`,
    String.raw`(^|/)(\.(cursorrules|windsurfrules|clinerules|roorules|mcp\.json)|opencode\.jsonc?)$`,
    String.raw`^\.github/(copilot-instructions\.md$|(instructions|prompts|agents|skills|chatmodes|hooks)/)`,
  ].join("|"),
  "i",
);
const HOOKS = new RegExp(
  [
    String.raw`(^|/)\.(husky|githooks|git-hooks|lefthook)/`,
    String.raw`(^|/)\.?lefthook(-local)?\.(ya?ml|toml|jsonc?)$`,
    String.raw`(^|/)(\.pre-commit-(config|hooks)\.ya?ml|\.overcommit\.yml|\.lintstagedrc(\.\w+)?|lint-staged\.config\.\w+|\.?simple-git-hooks\.\w+)$`,
    // The names that Git itself looks for, in whatever directory the project keeps them.
    String.raw`(^|/)(pre-commit|prepare-commit-msg|commit-msg|post-commit|pre-push|pre-rebase|post-checkout|post-merge|post-rewrite)(\.sh)?$`,
  ].join("|"),
  "i",
);

const RULES: readonly Rule[] = [
  {
    name: "CI and release workflows",
    reason: "Runs with access to secrets and decides what gets released.",
    path: /^\.github\/(workflows|actions)\/|(^|\/)(\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.yml)$|(^|\/)\.circleci\//,
  },
  {
    name: "Review control",
    reason: "Decides who has to review and what reviewers get to see.",
    path: /(^|\/)(CODEOWNERS|\.gitattributes)$|^\.github\/adaptive-review\.json$/,
  },
  {
    name: "Agent instructions",
    reason: "Steers what coding agents do on the machine of everyone who uses them in this project.",
    path: AGENTS,
  },
  {
    name: "Git hooks",
    reason: "Runs code on the machine of everyone who works in this project.",
    path: HOOKS,
  },
  {
    name: "Access control",
    reason: "A mistake here can let the wrong people in.",
    words: words("auth authn authz authentication authorization oauth oauth2 saml permission permissions acl rbac credential credentials password passwords secret secrets"),
  },
  {
    name: "Security and cryptography",
    reason: "A mistake here often stays unnoticed until someone exploits it.",
    words: words("crypto cryptography security encryption signing"),
  },
  {
    name: "Data migrations",
    reason: "Changes stored data and is hard to undo.",
    words: words("migration migrations"),
  },
  {
    name: "Payments",
    reason: "A mistake here costs money.",
    words: words("payment payments billing"),
  },
];

/** Splits at separators and capital letters, and also keeps the whole parts and words without trailing digits. */
export function pathWords(path: string): Set<string> {
  const parts = path.split(/[/_.\-\s]+/);
  const inner = parts.flatMap((part) => part.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+\d*/g) ?? []);
  const all = [...parts, ...inner].map((word) => word.toLowerCase());
  return new Set([...all, ...all.map((word) => word.replace(/\d+$/, ""))]);
}

export function matchRules(file: { path: string; previousPath: string | null; lines: number; content: Content }): MatchedRule[] {
  const paths = file.previousPath ? [file.previousPath, file.path] : [file.path];
  const matches = (rule: Rule): boolean => {
    if (rule.path) {
      const hits = paths.filter((path) => rule.path!.test(path)).length;
      // Without changed lines, only a move into or out of these paths matters.
      return file.lines ? hits > 0 : paths.length === 2 && hits === 1;
    }
    return file.lines > 0 && file.content === "source" && paths.some((path) => !rule.words!.isDisjointFrom(pathWords(path)));
  };
  return RULES.filter(matches).map(({ name, reason }) => ({ name, reason, origin: "built-in" }));
}
