# Design

## Context

The project has a concept (`docs/concept.md`) but no source code. See proposal.md for the motivation and the specs for the required behavior.

The decisions below rest on measurements from December 2026 with 94 public pull requests from 12 repositories (median 18.5 files and 678 changed lines). The sample is not representative of all projects.

## Goals / Non-Goals

**Goals:**

- A core without input or output that later milestones can extend: an agent adds groups and spots to the same data.
- Only one module knows GitHub, so that another platform can be added later.

**Non-Goals:**

- A server, a database or a cache.
- Rules that predict bugs.

## Decisions

### Structure: one data model, three outputs

```
reference ─> github ─> classify ─┐
                       tree     ─┼─> overview ─> page | text | json
                       rules    ─┘
```

| Module | Task |
|---|---|
| `reference` | Reads the reference or address and allows only valid characters |
| `github` | Runs `gh` and returns the pull request with its files and diff links |
| `description` | Builds harmless HTML from the author's description |
| `classify` | Assigns each file to a part and a kind |
| `tree` | Arranges files along the directories, decides what starts open, adds unchanged neighbors |
| `rules` | Finds required spots |
| `overview` | Combines everything and checks the totals |
| `page`, `text`, `json` | Present the overview |
| `cli` | Reads options, writes output, opens the page |

Only `github` and `cli` have side effects. The JSON is the overview itself plus a format version, so the page can never show something the JSON lacks.

### Access to GitHub through `gh`

The tool starts `gh api` as a child process without a shell, always with `--hostname github.com`. It never sees a token. Five requests are enough for small pull requests: the pull request, its file list, `.gitattributes` from the base commit, and the project trees of the base and head commits. Long file lists need more pages.

- **Why not our own sign-in:** The tool would have to store tokens. Without sign-in, GitHub allows only 60 requests per hour and no private repositories.
- **Why not a local clone:** It is slower for large repositories and puts foreign files on the computer. The file list already contains everything this milestone needs.
- **Checked:** In all 94 pull requests, the sums of the file list equaled GitHub's totals. The two main requests took about 1.4 seconds for 102 files.
- `gh` also writes hints to its error output. The tool therefore only parses the standard output and uses the error output only after a failure. `gh` ends with status 4 if nobody is signed in.
- **Consistent state:** Each listed file that still exists contains the head commit in its `contents_url`. If it differs from the pull request's head commit, the tool loads everything once more. If all files are deleted, only the totals can be compared.

### Composition from paths

Deleted files are assigned first. Then come lockfiles, generated files, assets and binary files, then tests, then documentation and translations. The rest is source.

- Documentation is recognized by file extension and not by directory. Otherwise the source code of a documentation website would count as documentation, as it did in our first attempt with `supabase/supabase`.
- Assets are recognized by extension: `step`, `stp`, `iges`, `igs`, `stl`, `obj`, `ply`, `gltf`, `dae`, `dxf` and `svg`. Without this rule, 99 % of the source lines in `maximum-trainer/virtualrow#1650` were CAD data. The rule changes nothing in the 94 sample pull requests.
- Large JSON files such as manifests and reports still count as source, because their path does not tell them apart from configuration. A repository can mark them in `.gitattributes`.
- Only the `.gitattributes` file in the root directory is read. An explicit "not generated" mark there wins over the built-in patterns, and the last matching line applies.
- Node's `path.matchesGlob` does not fit, because `**` skips names that start with a dot. The tool gets a small matcher of its own. It must run in bounded time and must not turn foreign patterns into regular expressions, because these can be made extremely slow on purpose.

### A tree instead of a flat list of groups

This is the layout chosen in milestone 0. The project owner accepted it on December 29, 2026.

The first version separated the largest directories into at most eight groups. It was replaced on December 29, 2026, after the project owner tried it: rows such as "packages (other files)" hid where a directory belongs, and there was no way to look deeper or around.

- **Few rows at first:** The heaviest directory opens until the tree would exceed ten rows. In the 94 sample pull requests, the main tree starts with a median of 9 rows. A row that stands for many files starts closed if its files would exceed this limit.
- **One exception:** A top-level directory with more than half of the changed lines always opens. The limit alone kept `apps/docs` closed in `supabase/supabase#55461`, although it has 6,427 of 6,435 lines, so the first view said nothing about where the changes are. With the exception, 12 of the 94 pull requests start with more than ten rows, at most 15. The project owner chose this on December 30, 2026.
- **A separate branch:** In 16 of the 94 pull requests, more than half of the changed lines are docs, assets or generated files. Within the tree they would shrink the bars of the code. The branch therefore has bars with their own scale, which its heading states. At first it had no bars at all, which looked like a mistake.
- **Unchanged neighbors:** One request returns the project tree at the base commit. It was complete for `denoland/deno` with 19,322 entries. GitHub cuts off very large trees and says so. The overview then works without neighbors. A small number at the end of each open directory's row switches them on as quiet rows. Each directory has its own switch, because one for the whole tree would add hundreds of rows. The order is a separate switch for the whole page, because sorting and showing are different wishes: a first version combined them and was confusing. Two radio buttons and CSS do the sorting, since every row carries its place. In Firefox and Safari, the Tab key still follows the order by size. This needs no further request. What is inside an unchanged directory is left to GitHub, because the whole project would make the page many times larger. A first version used a line per directory, which added seven lines to the first view of `n8n-io/n8n#48141`.
- **No scripts:** Nested `<details>` elements and links within the page are enough. Chromium 159, Firefox 162 and WebKitGTK 2.54 open closed directories when a link leads into them. Safari itself was not available and is only represented by WebKitGTK. The prototype for `maximum-trainer/virtualrow#1650` with 1,539 files is a page of about 700 KB.

### Sizes for files without lines

GitHub reports zero changed lines for binary files. The project trees of the base and head commits contain the size and a content hash of every file. The base tree is already loaded for the unchanged neighbors, so sizes cost one more request.

- **Size after the change, not the difference:** A replaced file of the same size would otherwise show zero. The difference is stated once for the whole pull request, because it shows how much the project grows.
- **The hash finds hidden changes:** A binary file that is moved and replaced looks like a plain move in the file list.
- **How often it matters:** Only 4 of the 94 sample pull requests contain such files. In projects with many assets, such as virtualrow, they are most of the files.

### The description is closed at first

Reviewers usually open the overview from the pull request and have already read the description. It would take up space above the tree. In the first test, however, a title stayed unclear until the description explained it. The page therefore offers it one click away.

- **Formatted by GitHub:** The same request also returns the description as HTML. The tool does not trust it. It builds new HTML from the texts and a short list of elements without their attributes, and keeps only web addresses. This needs no Markdown library and looks like the original. Images are not loaded, because the page sends no requests. The first version showed plain text, which was hard to read.
- **The author's words:** The label makes clear that the text is a claim and not a result of the tool.

### Colors show the state of files

GitHub reports a state for each file. `added` and `copied` count as new, `renamed` as moved, `removed` as deleted, and everything else as changed.

- **Why the state:** New code has to be read as a whole, while an edit needs its surroundings. In 25 of the 94 pull requests, more than half of the changed lines are in new files. The need came up with `excalidraw/excalidraw#12832`, which copies a library into a new package.
- **Colors:** Amber for new, blue for changed, an amber outline for a file that moved here, a dotted gray outline for the place it has left, hatched gray for deleted. Amber and blue were checked for color blindness and contrast. They replaced green and blue, which the project owner found hard to tell apart. Dark red is reserved for required spots. Text uses darker or lighter shades of the same colors, so that it stays readable.
- **A column per state:** Each row first spelled out its states, for example "1 new, 49 changed, 19 moved, 27 deleted". The project owner found this too much text, and numbers in sentences cannot be compared. Now each state has a column. A first version repeated the symbol in every row. The project owner preferred the symbols above the columns, where they stay while scrolling, and empty columns for single files, because the bar already shows their state. The price: without color, a new and a changed file differ only in the words that appear when pointing at the bar. The owner also asked for a delta instead of `~`, which is easily overlooked and can mean "about". The word "files" stood above the symbols for a short time. The owner found it unnecessary, so pointing at a symbol says "Changed files" instead. Pointing at "lines" explains that added and deleted lines are added up. The origin of a moved file moved next to its name.
- **What gives way:** Source and tests no longer have colors of their own, because both together would need twice as many. The composition is a line of text above the tree, and rows with only tests say so.
- **Thin bars:** Each part of a bar is at least 3 pixels wide, 6 in the row of a single file, and 8 for moved files, because the color or outline would not be visible otherwise. The numbers next to it are exact.
- **Limit:** Rules see that files are new, but not that they were copied from another project. Saying so is up to the agent in milestone 2.

### A move is shown at both places

A move is two changes: a file is gone here and appears there. The first version listed moves below the tree, far away from the rows they belong to. Now both places are rows, and each names and links to the other.

- **Connected by pointing:** Pointing at one row highlights the other through CSS (`:has`). This needs one rule per file, so it stops after 200 moved files. The links work for all of them and with the keyboard.
- **Counted once:** The place that was left has no lines and does not count as a file. A directory only says "moved away" if the file is now outside of it.

### Size against a fixed scale

Bars only compare the rows of one pull request. Five changed lines therefore looked like a million. Three things correct this:

- **A ruler at the top** from 1 to 1 million lines. It is logarithmic, because sizes differ by a factor of a million.
- **Fixed at 1 million:** A longer scale would make the usual sizes harder to tell apart, and a growing one could not be compared. Above that, the bar ends in an arrow and the number stays exact.
- **A full bar stands for at least 500 lines.** The number is our choice, somewhat below the median of 678 lines in the sample.

The number of touched project files gives the relation to the project. Its lines of code are unknown, because GitHub only reports file sizes.

### Required spots are counted once

The number is a `<details>` element next to the directory. CSS hides it while the directory is open. This shows each spot at the deepest visible row and needs no script.

### Eight narrow path rules

| Rule | Matches |
|---|---|
| CI and release workflows | `.github/workflows/`, `.github/actions/`, `.gitlab-ci.yml`, `Jenkinsfile`, `azure-pipelines.yml`, `.circleci/` |
| Review control | `CODEOWNERS`, `.gitattributes` |
| Agent instructions | `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `SKILL.md`, `.mcp.json`, Copilot files in `.github`, and directories such as `.claude`, `.agents`, `.omp`, `.pi`, `.codex`, `.cursor` |
| Git hooks | `.husky`, `.githooks`, `lefthook.yml`, `.pre-commit-config.yaml`, `lint-staged` settings, and files named like a Git hook, such as `pre-commit` |
| Access control | auth, authn, authz, authentication, authorization, oauth, oauth2, saml, permission(s), acl, rbac, credential(s), password(s), secret(s) |
| Security and cryptography | crypto, cryptography, security, encryption, signing |
| Data migrations | migration(s) |
| Payments | payment(s), billing |

- **Result:** 22 of 94 pull requests have required spots, with a median of 2 and at most 10 files.
- **Agent instructions and Git hooks** act on the machine of whoever checks out the project. They matched 1 of the 94 pull requests, with two skill files, so they add little noise. This sample cannot show whether the list of names is complete. Hooks inside `package.json` are not recognized, because the rules only see paths.
- **Not configurable yet:** Own rules follow with the change `add-project-rules`. They come from the default branch or the reviewer's computer, because a pull request must not switch off its own checks.
- **Dependency lists such as `package.json` are left out.** They would raise this to 44 pull requests and up to 64 files. Marking that much makes the mark worthless.
- **"Session" and "sandbox" are left out.** The three matches for "session" had nothing to do with signing in, and "sandbox" alone would add 34 files.
- **Deleted tests are not a rule.** The only match was test data that had moved. The composition still shows deleted files.
- **Generated workflows count.** The picture in `docs/concept.md` shows two spots for `denoland/deno#37096`. The rule finds a third one, `ci.generated.yml`. It is in the branch for docs, assets and generated files, which therefore shows a mark too.

### A static page without scripts

The page is one HTML file with inline styles. Directories use the browser's own `<details>` element, and files are ordinary links. The layout follows the prototype `docs/ten-second-test/make_tree.py`.

- **Why not a web app:** This milestone needs no state. A page without scripts cannot run foreign code, opens at once, and can be saved. Milestone 4 needs a stored review state and may then add a local server that uses the same data.
- **Protection in two layers:** All foreign text is escaped. In addition, a content security policy forbids scripts, network access and forms. We checked in Chromium, Firefox and WebKitGTK that this policy alone also blocks scripts, images and styles in a local file.
- Links contain only the checked owner, repository, number and the SHA-256 of the path. GitHub uses this value as the anchor of a file's diff. This is not documented, but it matched in all three files we checked.
- The page is written to a new directory in the system's temporary directory. Directory and file are accessible only to the user.

### TypeScript on Node.js 24 without runtime dependencies

Node.js 24 runs TypeScript directly and has a test runner, so development needs only the compiler and type definitions. Node.js refuses TypeScript inside `node_modules`. The command therefore starts from compiled JavaScript, which later makes `npx` possible. Without runtime dependencies, reviewers have less foreign code to trust.

### Options

`adaptive-review <pull request> [--text | --json | --out <file>]`, plus `--help` and `--version`. The help text puts the short reference in quotes, because some shells treat `#` as a special character.

## Risks / Trade-offs

- **Milestone 0 favors another picture** → Only `page` depends on the layout. It is built last. The specs describe the tree but not its exact appearance.
- **Reviewers take "no rule matched" as "safe"** → The wording is part of the specs. One person who knows the design cannot test this, so it stays open until others use the tool.
- **Path words are English and incomplete** → Each spot names its rule, so gaps can be understood. Project rules follow in milestone 5.
- **GitHub changes the anchor of the diff links** → The link still opens the changed files, only not at the right one. The format is defined in one place.
- **GitHub lists at most 3,000 files** → The overview is marked as incomplete.
- **A browser in a sandbox cannot read the temporary directory** → `--out` writes the page elsewhere, and the help text says so.
- **Pages remain in the temporary directory** → They are private to the user, and the system cleans them up at its own pace.
