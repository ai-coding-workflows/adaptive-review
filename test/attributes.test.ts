import assert from "node:assert/strict";
import { test } from "node:test";
import { generatedMarks } from "../src/attributes.ts";

const cases: [string, string, boolean | null][] = [
  // pattern, path, expected with "linguist-generated"
  ["*.pb.go", "a/b/x.pb.go", true],
  ["*.pb.go", "a/b/x.go", null],
  ["api/client/**", "api/client/a/b.ts", true],
  ["api/client/**", "api/client", null],
  ["api/client/**", "x/api/client/a.ts", null],
  ["/gen.ts", "gen.ts", true],
  ["/gen.ts", "a/gen.ts", null],
  ["gen/*.ts", "gen/a.ts", true],
  ["gen/*.ts", "gen/a/b.ts", null],
  ["**/gen/**", "gen/a.ts", true],
  ["**/gen/**", "x/y/gen/z/a.ts", true],
  ["a/**/z.ts", "a/z.ts", true],
  ["a/**/z.ts", "a/b/c/z.ts", true],
  [".github/**", ".github/workflows/ci.yml", true],
  ["**/*.lock.yml", ".github/workflows/a.lock.yml", true],
  ["*", ".hidden", true],
  ["[abc].ts", "b.ts", true],
  ["[!abc].ts", "b.ts", null],
  ["[a-c]?.ts", "bz.ts", true],
  ["[]].ts", "].ts", true],
  ["[abc.ts", "[abc.ts", null],
  ["\\*.ts", "*.ts", true],
  ["\\*.ts", "a.ts", null],
  ['"with space.ts"', "with space.ts", true],
  ["dir/", "dir/a.ts", null],
  ["(a+)+$", "aaaa", null],
];

test("matches patterns like Git", () => {
  for (const [pattern, path, expected] of cases) assert.equal(generatedMarks(`${pattern} linguist-generated`)(path), expected, `${pattern} ~ ${path}`);
});

test("the last matching line applies, and marks can be taken back", () => {
  const mark = generatedMarks("# comment\n*.ts linguist-generated=true text\nsrc/*.ts -linguist-generated\nsrc/x.ts !linguist-generated\n*.ts text=auto\n[attr]foo linguist-generated\n");
  assert.equal(mark("a.ts"), true);
  assert.equal(mark("src/a.ts"), false);
  assert.equal(mark("src/x.ts"), null);
  assert.equal(generatedMarks("*.ts linguist-generated=false")("a.ts"), false);
});

test("a hostile pattern stays fast", () => {
  const start = performance.now();
  assert.equal(generatedMarks(`${"*a".repeat(500)}b linguist-generated`)("a".repeat(4000)), null);
  assert.equal(generatedMarks(`${"**/a/".repeat(300)}b linguist-generated`)("a/".repeat(2000) + "c"), null);
  assert.ok(performance.now() - start < 2000);
});
