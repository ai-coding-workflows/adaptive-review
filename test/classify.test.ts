import assert from "node:assert/strict";
import { test } from "node:test";
import { classify, stateOf } from "../src/classify.ts";
import { createOverview } from "../src/overview.ts";
import { blob, changed, exampleOverview, pullRequest } from "./helpers.ts";

const paths: Record<string, string[]> = {
  source: ["src/login.ts", "app.py", "main.go", "src/lib.rs", "App.java", "App.kt", "a.rb", "a.cs", "a.swift", "a.php", "package.json", "Dockerfile", "x.unknown", "docs/site/app.tsx", "src/latest.ts", "src/contest.py", "ci.yml"],
  tests: ["src/login.test.ts", "pkg/login_test.go", "tests/test_login.py", "test_login.py", "src/tests.rs", "LoginTest.java", "LoginTests.cs", "spec/a_spec.rb", "cypress/a.ts", "a/__mocks__/b.ts", "a.test-d.ts"],
  lockfile: ["package-lock.json", "a/pnpm-lock.yaml", "Cargo.lock", "go.sum", "tests/yarn.lock"],
  generated: ["src/generated/a.ts", "a.pb.go", "a_pb2.py", "x.min.js", "a/__snapshots__/b.snap", "vendor/a.go", "a.g.dart"],
  asset: ["a.step", "a.STP", "a.iges", "a.igs", "a.stl", "a.obj", "a.ply", "a.gltf", "a.dae", "a.dxf", "tests/logo.svg"],
  documentation: ["README.md", "docs/a.mdx", "a.rst", "a.adoc"],
  translation: ["i18n/de.json", "src/locales/de.yml", "a.po"],
};

test("assigns paths to parts and kinds", () => {
  for (const [expected, list] of Object.entries(paths)) {
    for (const path of list) {
      const { content, kind } = classify(path, false, null);
      assert.equal(kind ?? content, expected, path);
      assert.equal(content === "other", kind !== null);
    }
  }
  assert.equal(classify("a.bin", true, null).kind, "binary");
});

test("marks of the repository win over built-in patterns", () => {
  assert.equal(classify("api/client/a.ts", false, true).kind, "generated");
  assert.equal(classify("src/generated/a.ts", false, false).content, "source");
});

test("the pull request cannot mark its own files", () => {
  const files = [changed(".gitattributes", { additions: 1 }), changed("src/login.ts")];
  const overview = createOverview(pullRequest(files, { attributes: "" }));
  assert.equal(overview.files.find((f) => f.path === "src/login.ts")!.content, "source");
});

test("maps every GitHub state", () => {
  const states = { added: "new", copied: "new", modified: "changed", changed: "changed", unchanged: "changed", renamed: "moved", removed: "deleted" };
  for (const [status, expected] of Object.entries(states)) assert.equal(stateOf(status), expected);
});

test("the examples have the expected composition", async () => {
  const lines = async (name: string) => Object.values((await exampleOverview(name)).parts).map((p) => p.lines);
  assert.deepEqual(await lines("deno-37096"), [535, 320, 10520, 53]);
  assert.deepEqual(await lines("excalidraw-12849"), [3113, 1721, 0, 251]);
  const { totals } = await exampleOverview("excalidraw-12832");
  assert.deepEqual([totals.states.new.files, totals.states.changed.files, Math.round((100 * totals.states.new.lines) / totals.lines)], [33, 29, 96]);
});

const zero = { additions: 0, deletions: 0, hasPatch: false };
const binaries = [
  changed("new.png", { ...zero, status: "added" }), changed("changed.png", zero), changed("gone.png", { ...zero, status: "removed" }),
  changed("b/renamed.png", { ...zero, status: "renamed", previousPath: "a/renamed.png" }), changed("b/replaced.png", { ...zero, status: "renamed", previousPath: "a/replaced.png" }),
  changed("src/__init__.py", { ...zero, status: "added" }),
];
const baseTree = [blob("changed.png", "1", 10), blob("gone.png", "2", 20), blob("a/renamed.png", "3", 30), blob("a/replaced.png", "4", 40)];
const headTree = [blob("new.png", "5", 5), blob("changed.png", "6", 11), blob("b/renamed.png", "3", 30), blob("b/replaced.png", "7", 44), blob("src/__init__.py", "8", 0)];

test("measures files whose lines cannot be counted", () => {
  const { files, totals } = createOverview(pullRequest(binaries, { baseTree, headTree }));
  const size = Object.fromEntries(files.map((f) => [f.path, f.size && [f.size.before, f.size.after]]));
  assert.deepEqual(size, { "new.png": [0, 5], "changed.png": [10, 11], "gone.png": [20, 0], "b/renamed.png": null, "b/replaced.png": [40, 44], "src/__init__.py": null });
  assert.deepEqual([totals.uncounted, totals.sizeBefore, totals.sizeAfter], [{ files: 4, size: 80 }, 70, 60]);
  assert.equal(files.find((f) => f.path === "b/replaced.png")!.state, "moved");
  assert.equal(files.find((f) => f.path === "src/__init__.py")!.content, "source");
});

test("without a project tree, sizes are unknown but binary files are still recognized", () => {
  const { files, projectTreeComplete } = createOverview(pullRequest(binaries, { baseTree: null, headTree }));
  assert.equal(projectTreeComplete, false);
  assert.ok(files.every((f) => f.size === null));
  assert.equal(files.find((f) => f.path === "changed.png")!.kind, "binary");
});
