# First-look test

It was called "ten-second test" until December 30, 2026. The directory keeps its name.

This is milestone 0 of the [roadmap](../concept.md#roadmap-proposed). It checks whether the overview shows the right things quickly, before anyone builds it. The pages use the rules of milestone 1 and no AI.

The project currently has one developer, so one person runs the test. It has two parts, because nobody can judge both speed and correctness on the same pull request.

**Outcome (29 December 2026):** The project owner accepted the tree layout as a good first step. Milestone 0 is done. Two points were not tested: how long it takes to grasp an unseen pull request in the final layout, and whether other people understand it. Task 6.2 of the proposal repeats the test with the real page.

**First run with the real page (30 December 2026):** Changes were easy to grasp with some knowledge of the project. The run led to several changes, see [below](#findings-from-the-first-run-with-the-real-page-30-december-2026). The owner tried them round by round and confirmed the result on December 31, 2026. The overview passes the test for the owner. Written answers for each unseen pull request were not recorded, and whether other people understand the page is still untested.

## The test

Both parts are on one page, which uses the real overview of the tool. It takes about 25 minutes and needs the setup from the [README](../../README.md).

```bash
node docs/ten-second-test/make_test.ts --known "maximum-trainer/virtualrow#1650" "n8n-io/n8n#48141" "supabase/supabase#55331" "zed-industries/zed#68180" "supabase/supabase#55461" "excalidraw/excalidraw#13089"
```

The first pull request is the practice round, `--known` names the one for part A, and the others are for part B. Do not open those before the test. Open `docs/ten-second-test/out/test.html` in a browser, and copy your answers at the end, because the page does not save them.

### Part A: a pull request you know

This checks whether the picture is **right**. It is the last round.

**Passed when** the picture shows the main focus you had in mind and hides none of the files a reviewer must read.

### Part B: pull requests you have not seen

This checks whether the picture is **easy to grasp**. Time is no longer measured. About a minute is a sensible goal. Look at each overview until you know enough, then answer from memory. The page shows the expected answers next to yours. Afterwards, check on GitHub whether the picture misled you.

**Passed when** all three answers are right for every measured picture, and no picture misled you.

| Question | Correct when |
|---|---|
| Purpose | the core of the title is right |
| Main focus | it names the directory where most changed lines or most source code are, or a directory above it, or describes it |
| Marked | it says whether something was marked, and names the area if so. File names are not needed, because nobody has to remember them while using the tool |

## Results

The results below come from the throwaway pages of milestone 0. `make_tree.py` and `rules.py` still create them.

| Part | Pull request | Seconds | Purpose | Main focus | First spot | Misleading? | Notes |
|---|---|---|---|---|---|---|---|
| A | maximum-trainer/virtualrow#1650, first rules | – | | **wrong** | none marked | **yes** | see below |
| A | maximum-trainer/virtualrow#1650, tree | – | right | right: graphics | **missing:** leftover files | no | see below |
| B | maximum-trainer/virtualrow#1242 | – | understandable | – | – | no | seen before in another layout |
| B | denoland/deno#37096 | – | – | deletions very clear | marks clear | no | seen before in another layout |
| B | n8n-io/n8n#48141 | not reported | title right, meaning unclear | right | saw the marked files, could not name them | not reported | see below |
| B | excalidraw/excalidraw#12849 | | | | | | |

### With the real page (milestone 1)

| Part | Pull request | Seconds | Purpose | Main focus | Marked | Misleading? |
|---|---|---|---|---|---|---|
| B | supabase/supabase#55331 | not measured | – | – | noticed and opened | counts were repeated in every open directory |
| B | zed-industries/zed#68180 | not measured | – | – | – | facts at the top were unreadable at a glance |
| B | supabase/supabase#55461 | | | | | |
| B | excalidraw/excalidraw#13089 | | | | | |
| A | maximum-trainer/virtualrow#1650 | – | – | | – | |

The owner reported findings instead of answers for each pull request. A dash or an empty cell means that nothing was reported.

### Findings from the first run with the real page (30 December 2026)

**Clear:** "I can get all changes quickly now, if I have some domain knowledge." The overview only helps reviewers who know the project. The pull request's own text stays an important source.

| Finding | Change |
|---|---|
| Moves were listed far away from the files | Both places are rows of the tree and lead to each other |
| "3 to read" appeared in every open directory, and one click marked the whole list | Only the deepest visible row counts, and the number opens and closes its own spots |
| Unchanged neighbors were not recognized as context | They open as quiet rows of the tree |
| A million changed lines looked like five | Ruler with a fixed scale, touched project files, and at least 500 lines per full bar |
| Facts at the top were "a text desert" | Separate large numbers, and file counts in the legend |
| Docs and assets had no bars | They have bars with their own scale |
| The description was unformatted | It is shown with its formatting |
| The column with file states had too much text (31 December) | A column of numbers for each state, with its symbol above |
| Agent instructions and Git hooks were not marked (31 December) | Two more rules |

**Open ideas:** recognize dangerous changes by their content and not only by their path, and let users name areas such as frontend, backend or tooling.

### Finding from virtualrow#1650 (29 December 2026)

The rules processed all 1,539 files, and the totals match GitHub. The picture was still misleading:

- 33 CAD files (`.step`) counted as source, because files of unknown type do. They made up 3,434,332 of 3,462,412 source lines, or 99%.
- The largest groups were therefore asset directories. All 157 changed TypeScript source files were in "Other files", in a bar that was barely visible.
- 1,041 binary 3D models (`.glb`) have no changed lines, so the picture did not show them at all.

The rules were corrected the same day: CAD, 3D and SVG files count as assets, and docs, assets and generated files share one last group without a bar. The picture now shows 28,080 lines of source, led by `scripts`, and states the 1,114 remaining files as text.

One weakness remains: "Other files" is the second largest group, mostly because of large JSON files such as `compression-report.json`. Marking them as `linguist-generated` in the repository's `.gitattributes` would move them.

### Finding from the first attempt at part B (29 December 2026)

A fixed limit of ten seconds was too short, because the layout was unfamiliar. The overview is therefore not self-explanatory at first sight. The test now explains the picture first and measures the time. If the time does not drop to about ten seconds with practice, the layout is too complicated.

### Findings from the practice round (29 December 2026)

`excalidraw/excalidraw#12832` copies a library into a new package. The picture showed large blue bars, but not that they were all new code. The bars now show new, changed and deleted files.

The flat list of groups was hard to place in the project. A tree replaces it. Folders open in place, and each one can show its unchanged neighbors. The findings above describe the earlier flat list.

### Findings from n8n#48141 (29 December 2026)

- **The title was read but not understood.** Without domain knowledge, it stayed unclear what "check" means. The pull request's own description explains it in its first paragraph, but the overview did not show it. Of the 94 sample pull requests, 90 have a paragraph of text in their description. The first one has a median of 31 words.
- **The description is now available but closed.** Reviewers usually come from the pull request and have already seen it, so it should not take up space. One click shows it again. The test is stricter than daily use here, because the tester has not seen the pull request first.
- **The marks worked, the memory question did not.** The marked files were noticed and would have been read. Nobody has to remember paths while using the tool, so noticing the marks matters more than naming them.

### Findings from part A (29 December 2026)

The author of virtualrow#1650 was asked what a reviewer had to look at:

- **Main focus:** an overhaul of the graphics. The title and the tree show this.
- **Testing the application** was essential. This is outside the scope of this tool.
- **Leftover files:** whether an agent committed temporary files or directories. The overview does not help with this. The pull request adds 869 files, but only nine new places in the project, for example `public/assets/flora/tree-cards` and `scripts/gfx-quality`. Most of them are hidden in the closed branch for docs, assets and generated files.
- A search for typical names such as `tmp`, `scratch`, `.log` or `.bak` found nothing in this pull request and nothing in the 94 sample pull requests. It raises no false alarms there, but it is not proven to find anything.

### Findings from part B with the tree (29 December 2026)

- Clear at once: the deletions in deno#37096 and the "1 to read" marks.
- "Docs, assets, generated" looked like a directory, and source files had no heading. Both are now headings of the same kind.
- Green and blue were hard to tell apart. New files are now amber.
- The marks now lead to the reading list, and moved files can be followed from the old to the new directory.
- Files without countable lines, such as images and models, showed 0. They now show their size. In virtualrow#1650, 1,070 such files have 37 MB, 15 MB more than before.

## What follows

- **Passed:** Milestone 1 uses this layout.
- **The picture is wrong (part A):** Correct the rules in the [proposal](../../openspec/changes/add-rule-based-overview/proposal.md) and create the picture again.
- **The picture is hard to grasp (part B):** Change only the part that failed and test with new pull requests. If several questions fail, try another picture, for example the [change map](../images/change-map.svg).

## Limits

One person who knows the design finds problems, but cannot show that others understand the picture. In particular, it stays open whether others take "No built-in rule matched" for "safe to approve". Repeat part B with anyone who joins later. This does not block any milestone.

The files in `out/` can contain titles and paths of private projects. Git ignores this directory.
