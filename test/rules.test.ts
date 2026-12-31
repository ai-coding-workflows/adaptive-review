import assert from "node:assert/strict";
import { test } from "node:test";
import { createOverview } from "../src/overview.ts";
import { changed, exampleOverview, pullRequest } from "./helpers.ts";
import type { ChangedFile } from "../src/github.ts";

const rules = (file: ChangedFile, attributes = "") => createOverview(pullRequest([file], { attributes })).files[0]!.rules.map((r) => r.name);
const ACCESS = "Access control";

test("finds the required spots of the examples", async () => {
  const deno = await exampleOverview("deno-37096");
  assert.deepEqual(deno.requiredSpots, ["cli/tools/publish/auth.rs", ".github/workflows/ci.generated.yml", ".github/workflows/ci.ts"]);
  assert.deepEqual((await exampleOverview("excalidraw-12849")).requiredSpots, []);
});

test("matches critical paths", () => {
  const expected: Record<string, string[]> = {
    ".github/workflows/ci.yml": ["CI and release workflows"], ".github/actions/x/action.yml": ["CI and release workflows"], "a/.gitlab-ci.yml": ["CI and release workflows"],
    "Jenkinsfile": ["CI and release workflows"], "docs/.github/workflows/ci.yml": [], CODEOWNERS: ["Review control"], ".gitattributes": ["Review control"],
    "src/ClientSecretsTable.vue": [ACCESS], "src/authors/list.ts": [], "src/OAuth2Client.ts": [ACCESS], "src/SAMLResponse.ts": [ACCESS], "src/auth/login.test.ts": [], "docs/auth.md": [],
    "src/auth/encryption.ts": [ACCESS, "Security and cryptography"], "db/migrations/001.sql": ["Data migrations"], "src/billing/a.ts": ["Payments"], "src/immigration.ts": [],
  };
  for (const [path, names] of Object.entries(expected)) assert.deepEqual(rules(changed(path)), names, path);
});

test("agent instructions and git hooks count at any depth, whatever their type", () => {
  const expected: Record<string, string[]> = {
    "Agent instructions": ["CLAUDE.md", "AGENTS.MD", "packages/a/AGENTS.md", ".claude/settings.json", ".claude/skills/x/run.sh", ".agents/skills/x/SKILL.md", "skills/x/SKILL.md", ".omp/a.yml", ".pi/a.ts", ".cursor/rules/a.mdc", ".mcp.json", ".github/copilot-instructions.md"],
    "Git hooks": [".husky/pre-commit", ".husky/lib/a.js", ".githooks/x", "scripts/hooks/pre-push", "lefthook.yml", ".lefthook-local.yml", ".pre-commit-config.yaml", ".lintstagedrc.json"],
  };
  for (const [name, paths] of Object.entries(expected)) for (const path of paths) assert.deepEqual(rules(changed(path)), [name], path);
  for (const path of ["src/agents/list.ts", "docs/claude.ts", "src/hooks/useState.ts", "src/pi/a.ts", "docs/pre-commit.md", "src/claude/a.ts"]) assert.deepEqual(rules(changed(path)), [], path);
  // An agent works with these files even if they are marked as generated or only moved there.
  assert.deepEqual(rules(changed("CLAUDE.md"), "*.md linguist-generated"), ["Agent instructions"]);
  assert.deepEqual(rules(changed("CLAUDE.md", { status: "renamed", previousPath: "docs/a.md", additions: 0, hasPatch: false })), ["Agent instructions"]);
});

test("deleted source counts, deleted tests do not", () => {
  assert.deepEqual(rules(changed("src/auth.ts", { status: "removed" })), [ACCESS]);
  assert.deepEqual(rules(changed("src/auth.test.ts", { status: "removed" })), []);
});

test("a generated workflow is still a required spot", () => {
  assert.deepEqual(rules(changed(".github/workflows/a.yml"), "*.yml linguist-generated"), ["CI and release workflows"]);
});

test("a rename does not avoid a rule", () => {
  const moved = (previousPath: string, path: string, additions: number) => rules(changed(path, { status: "renamed", previousPath, additions, hasPatch: additions > 0 }));
  assert.deepEqual(moved("src/auth/check.ts", "src/util/check.ts", 30), [ACCESS]);
  assert.deepEqual(moved("src/auth/check.ts", "src/util/check.ts", 0), []);
  assert.deepEqual(moved(".github/CODEOWNERS", "docs/owners.txt", 0), ["Review control"]);
  assert.deepEqual(moved("old.yml", ".github/workflows/new.yml", 0), ["CI and release workflows"]);
  assert.deepEqual(moved(".github/workflows/a.yml", ".github/workflows/b.yml", 0), []);
});

test("settings in the pull request change nothing, and every rule has a reason", () => {
  const files = [changed("src/auth.ts"), changed(".adaptive-review.yml", { status: "added" }), changed("adaptive-review.config.json", { status: "added" })];
  const overview = createOverview(pullRequest(files));
  assert.deepEqual(overview.requiredSpots, ["src/auth.ts"]);
  assert.ok(overview.files.flatMap((f) => f.rules).every((r) => r.reason.length > 20));
});
