import assert from "node:assert/strict";
import { test } from "node:test";
import { createOverview } from "../src/overview.ts";
import type { Directory } from "../src/tree.ts";
import { blob, changed, example, exampleOverview, find, flatten, folder, pullRequest } from "./helpers.ts";

const names = (d: Directory) => d.directories.map((x) => x.path);
const allFiles = (d: Directory | null): string[] => (d ? flatten(d).flatMap((x) => x.files) : []);

test("the first view of the large example", async () => {
  const { tree } = await exampleOverview("deno-37096");
  assert.deepEqual(names(tree.main), ["cli", "tests", "tools", ".github/workflows", "libs/cli_parser/src"]);
  const cli = find(tree.main, "cli")!;
  assert.deepEqual([cli.open, cli.files.length, names(cli)], [true, 8, ["cli/tools", "cli/util", "cli/args"]]);
  assert.deepEqual(flatten(tree.main).filter((d) => d.open).map((d) => d.path), ["", "cli"]);
  assert.equal(tree.main.sums.lines + tree.other!.sums.lines, 11428);
  assert.equal(tree.other!.open, false);
});

test("every file appears once, and sums match, in all examples", async () => {
  for (const name of ["deno-37096", "excalidraw-12849", "excalidraw-12832", "n8n-48141"]) {
    const o = await exampleOverview(name);
    const listed = [...allFiles(o.tree.main), ...allFiles(o.tree.other)];
    assert.deepEqual(listed.sort(), o.files.map((f) => f.path).sort(), name);
    const parts = Object.values(o.parts);
    assert.equal(parts.reduce((n, p) => n + p.lines, 0), o.totals.additions + o.totals.deletions);
    assert.equal(parts.reduce((n, p) => n + p.files, 0), o.files.length);
    assert.equal(o.tree.main.sums.lines + (o.tree.other?.sums.lines ?? 0), o.totals.lines);
    const lines = new Map(o.files.map((f) => [f.path, f.additions + f.deletions]));
    for (const d of [...flatten(o.tree.main), ...(o.tree.other ? flatten(o.tree.other) : [])]) {
      const below = d.directories.reduce((n, x) => n + x.sums.lines, 0) + d.files.reduce((n, p) => n + lines.get(p)!, 0);
      assert.equal(d.sums.lines, below, d.path);
      assert.equal(d.sums.files, allFiles(d).length);
    }
    const open = flatten(o.tree.main).filter((d) => d.open);
    const rows = open.reduce((n, d) => n + Math.min(d.directories.length, 9) + [d.files, d.movedAway].reduce((s, l) => s + (l.length > 3 ? 1 : l.length), 0), 0);
    assert.ok(rows <= 10, `${name}: ${rows} rows`);
  }
});

test("the order of the files does not matter", async () => {
  const data = await example("deno-37096");
  const shuffled = data.files.map((f, n) => ({ f, key: (n * 7919) % 101 })).sort((a, b) => a.key - b.key).map((x) => x.f);
  assert.deepEqual(createOverview({ ...data, files: shuffled }), createOverview(data));
});

test("assets do not outweigh the code, not even deleted ones", () => {
  const o = createOverview(pullRequest([changed("models/a.step", { additions: 9000 }), changed("models/b.step", { status: "removed", deletions: 500 }), changed("src/a.ts")]));
  assert.deepEqual(names(o.tree.main), ["src"]);
  assert.equal(o.tree.other!.sums.files, 2);
});

test("documentation only forms the main tree", () => {
  const o = createOverview(pullRequest([changed("docs/a.md"), changed("README.md")]));
  assert.deepEqual([names(o.tree.main), o.tree.main.files, o.tree.other], [["docs"], ["README.md"], null]);
});

test("renames only, a single directory, and an empty pull request", () => {
  const files = Array.from({ length: 14 }, (_, n) => changed(`new/f${n}.ts`, { status: "renamed", previousPath: `old/f${n}.ts`, additions: 0, hasPatch: false }));
  const o = createOverview(pullRequest(files));
  assert.deepEqual([o.totals.files, o.totals.lines, names(o.tree.main), o.moves.map((m) => [m.from, m.to, m.files.length])], [14, 0, ["new", "old"], [["old", "new", 14]]]);
  assert.deepEqual(createOverview(pullRequest([])).tree.main.directories, []);
});

test("combines moves of whole directories", async () => {
  const { moves } = await exampleOverview("n8n-48141");
  const base = "packages/cli/src/modules/";
  assert.deepEqual(moves.map((m) => [m.from.replace(base, ""), m.to.replace(base, ""), m.files.length]), [
    ["sso-saml", "inbound-auth-core/saml", 14], ["sso-saml", "inbound-auth-core", 1], ["sso-saml/errors", "inbound-auth-core/saml", 1],
  ]);
});

test("shows what is next to the change, but not for new directories", async () => {
  const { tree } = await exampleOverview("excalidraw-12832");
  const [near] = find(tree.main, "packages")!.unchanged;
  assert.deepEqual([near!.directories.map((d) => d.name), near!.files], [["fractional-indexing", "history", "laser-pointer"], ["eslintrc.base.json", "tsconfig.base.json"]]);
  assert.deepEqual(find(tree.main, "packages/sloppy")!.unchanged, []);
});

test("directories in one row show their neighbors separately", () => {
  const baseTree = [folder("a"), blob("a/x", "1", 1), folder("a/b"), blob("a/b/f.ts", "2", 1), folder("a/c"), folder("a/c/d"), blob("a/c/d/y", "3", 1)];
  const { tree } = createOverview(pullRequest([changed("a/b/f.ts")], { baseTree }));
  assert.deepEqual(find(tree.main, "a/b")!.unchanged, [{ path: "a", directories: [{ name: "c", files: 1 }], files: ["x"], elsewhere: [] }]);
});

test("a moved file also marks the place it has left, without being counted twice", async () => {
  const { tree } = await exampleOverview("n8n-48141");
  const at = (path: string) => find(tree.main, `packages/cli/src/modules${path}`)!;
  assert.deepEqual([at("").sums.movedAway, at("/sso-saml").sums.movedAway, at("/sso-saml").sums.files], [0, 16, 2]);
  assert.equal(flatten(tree.main).reduce((n, d) => n + d.movedAway.length, 0), 16);
});

test("a directory with most of the lines opens beyond the limit, but nothing else does", () => {
  const inside = Array.from({ length: 8 }, (_, n) => [changed(`app/d${n}/a.ts`, { additions: n ? 5 : 500 }), changed(`app/d${n}/b.ts`)]).flat();
  const beside = (additions: number) => ["x", "y", "z"].map((d) => changed(`${d}/a.ts`, { additions }));
  const open = (additions: number) => flatten(createOverview(pullRequest([...inside, ...beside(additions)])).tree.main).filter((d) => d.open).map((d) => d.path);
  assert.deepEqual(open(1), ["", "app"]);
  // With 543 of 1,143 lines, the usual limit applies.
  assert.deepEqual(open(200).includes("app"), false);
});

test("each tree says which changed neighbors the other one lists", () => {
  const baseTree = [folder("a"), blob("a/x.ts", "1", 1), blob("a/f.ts", "2", 1), blob("a/README.md", "3", 1)];
  const o = createOverview(pullRequest([changed("a/f.ts"), changed("a/README.md"), changed("a/docs/new.md", { status: "added" })], { baseTree }));
  assert.deepEqual(find(o.tree.main, "a")!.unchanged[0], { path: "a", directories: [], files: ["x.ts"], elsewhere: [{ name: "README.md", directory: false }, { name: "docs", directory: true }] });
  assert.deepEqual(find(o.tree.other!, "a")!.unchanged[0], { path: "a", directories: [], files: ["x.ts"], elsewhere: [{ name: "f.ts", directory: false }] });
});
