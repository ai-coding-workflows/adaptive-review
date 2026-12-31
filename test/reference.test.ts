import assert from "node:assert/strict";
import { test } from "node:test";
import { UserError } from "../src/errors.ts";
import { parseReference } from "../src/reference.ts";

const deno = { owner: "denoland", repo: "deno", number: 37096 };

test("accepts the short reference and addresses", () => {
  for (const input of [
    "github:denoland/deno#37096",
    "https://github.com/denoland/deno/pull/37096",
    "https://github.com/denoland/deno/pull/37096/",
    "https://github.com/denoland/deno/pull/37096/files",
    "https://github.com/denoland/deno/pull/37096/changes?w=1#diff-abc",
  ]) assert.deepEqual(parseReference(input), deno, input);
});

test("rejects everything else and shows both forms", () => {
  for (const input of [
    "", "denoland/deno", "github:denoland/deno", "github:denoland/deno#", "github:denoland/deno#0", "github:denoland/deno#1x",
    "https://gitlab.com/denoland/deno/pull/1", "https://github.com.evil.example/denoland/deno/pull/1", "http://github.com/denoland/deno/pull/1",
    "https://github.com/denoland/deno/issues/1", "github:deno land/deno#1", "github:denoland/de?no#1", "github:denoland/..#1",
    "github:-x/deno#1", "github:denoland/deno#1\n", "github:a/b/c#1", "--help/x#1",
  ]) {
    assert.throws(() => parseReference(input), (e) => e instanceof UserError && e.exitCode === 2 && /github:owner/.test(e.message) && /\/pull\/184/.test(e.message), JSON.stringify(input));
  }
});
