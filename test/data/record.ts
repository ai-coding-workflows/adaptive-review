/**
 * Records test data from GitHub, reduced to what the tool reads:
 *   npm run record -- denoland/deno#37096
 * The project trees keep only the directories the pull request touches and their direct entries.
 */
import { writeFileSync } from "node:fs";
import { parseReference } from "../../src/reference.ts";
import { runGh } from "../../src/github.ts";

interface File { filename: string; previous_filename?: string; status: string; additions: number; deletions: number; patch?: string; contents_url?: string }
interface Tree { truncated: boolean; tree: { path: string; type: string; sha: string; size?: number }[] }

const api = async (path: string, ...options: string[]) => runGh(["api", "--hostname", "github.com", ...options, path]);

for (const name of process.argv.slice(2)) {
  const { owner, repo, number } = parseReference(`github:${name}`);
  const root = `repos/${owner}/${repo}`;
  const { title, user, body, body_html, additions, deletions, changed_files, base, head } = JSON.parse(await api(`${root}/pulls/${number}`, "-H", "Accept: application/vnd.github.full+json"));
  const files = (JSON.parse(await api(`${root}/pulls/${number}/files?per_page=100`, "--paginate", "--slurp")) as File[][]).flat();
  const touched = new Set([""]);
  for (const path of files.flatMap((f) => [f.filename, f.previous_filename ?? f.filename])) {
    const parts = path.split("/");
    for (let n = 1; n < parts.length; n++) touched.add(parts.slice(0, n).join("/"));
  }
  const tree = async (sha: string) => {
    const full = JSON.parse(await api(`${root}/git/trees/${sha}?recursive=1`)) as Tree;
    const near = full.tree.filter((e) => touched.has(e.path.split("/").slice(0, -1).join("/")));
    return { truncated: full.truncated, tree: near.map((e) => ({ path: e.path, type: e.type, sha: e.sha.slice(0, 12), size: e.size })) };
  };
  const attributes = await api(`${root}/contents/.gitattributes?ref=${base.sha}`, "-H", "Accept: application/vnd.github.raw+json").catch(() => null);
  const data = {
    pull: { title, user: user && { login: user.login }, body, body_html, additions, deletions, changed_files, base: { sha: base.sha }, head: { sha: head.sha } },
    files: files.map((f) => ({
      filename: f.filename, previous_filename: f.previous_filename, status: f.status, additions: f.additions, deletions: f.deletions,
      patch: f.patch === undefined ? undefined : "", contents_url: f.contents_url && `?ref=${f.contents_url.split("ref=")[1]}`,
    })),
    attributes,
    baseTree: await tree(base.sha),
    headTree: await tree(head.sha),
  };
  const target = new URL(`${repo}-${number}.json`, import.meta.url);
  writeFileSync(target, JSON.stringify(data).replaceAll('{"filename"', '\n{"filename"').replaceAll('{"path"', '\n{"path"') + "\n");
  console.log(target.pathname, files.length);
}
