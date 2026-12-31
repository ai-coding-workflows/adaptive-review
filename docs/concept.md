# Adaptive Review: Concept and Roadmap

As of December 31, 2026. This is a draft for discussion. Milestone 1 of the [roadmap](#roadmap-proposed) is built. "Adaptive Review" is a working title.

Adaptive Review should make large pull requests quicker to understand. Reviewers first see what a change is about and how it is distributed. They only go down to the lines where there is a reason to: critical files, hard rules, or a hint from the agent.

**Decided** means the direction is set. **Proposed** means the decision is still open. The [analysis of alternatives](alternatives.md) explains when another tool is a better fit.

## The first look

![Overview of a pull request: one bar for source code and tests, then one bar per group with the spots to read marked in orange and the review state](images/overview.svg)

This draft uses data from [excalidraw/excalidraw#12849](https://github.com/excalidraw/excalidraw/pull/12849). The groups and the spots to read come from an experiment with rules and an agent. Only the review state on the right is made up. A check mark means that all spots in the group have been read.

After the first look, reviewers should know:

| Question | Answer in the picture |
|---|---|
| What is it about? | Title and one sentence |
| How big is it really? | Top bar: 3,113 of 5,085 lines are source code |
| Where is the main focus? | One bar per group, here "Interaction" |
| Where do I need to look? | Orange spots to read, 294 lines in total |
| What is still open? | The "Reviewed to" column |

## Guiding principles

1. **Abstraction before lines** (decided). Each depth answers its own question. Lines only appear with a reason.
2. **What matters at a glance** (decided). Size, main focus and spots to read are visible before anyone reads a paragraph.
3. **Rules and agent together** (decided). Rules ensure completeness and give the same result on every run. The agent explains how things fit together and finds spots that no rule knows about.
4. **Unread code stays visible** (proposed). Every changed line belongs to a group. At the end, the tool shows what nobody has read.
5. **The code under review is only data** (decided). The tool comes from a source the reviewers trust, never from the project under review.

## Four depths (proposed)

| Depth | Reviewers see | Rules provide | The agent provides |
|---|---|---|---|
| Overview | purpose, size, anything unusual | composition, distribution, required spots | background and core idea |
| Groups | what changes functionally | a check that nothing is missing | groups with one sentence each |
| Symbols | interfaces, tests, affected code outside the diff | the complete list | which of these are worth a question |
| Lines | only spots with a reason | required spots, such as critical files or removed exports | more spots, each with a reason |

- **The upper depths follow the [explain-diff](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524) skill:** background first, then the core idea, then the code.
- **The agent may add but never remove.** A required spot stays, even if the agent considers it harmless.
- **Groups are made of hunks, not files.** One file can belong to several groups. Anything the agent does not assign appears as its own group.
- **Without an agent**, the overview is a tree of the project's directories (decided). It starts with about ten rows and opens in place. Bars show new, changed and deleted files, and each directory can show its unchanged neighbors.
- **The depth is what gets stored**, for example "reviewed to symbols", and not just a check mark.
- **Affected code outside the diff** belongs to the symbols. In the example, the PR switches three calls to a new function, while 26 other files still use the old one. No changed line shows whether that is intentional.

## Presentation and usability

### Every depth starts with a picture (proposed)

| Depth | Picture |
|---|---|
| Overview | bars per group, or without an agent per directory |
| Groups | the same bars per file, largest first |
| Symbols | for each interface, how many calls have been switched and how many have not |
| Lines | the excerpt with its reason and origin (rule or agent) |

Showing the distribution pays off because it is very uneven. In our measurements, just five files held a median of 86% of the changed source lines, although the PRs had a median of 14 source files. An alphabetical file list hides this.

### Size is not risk

The bars show where a lot happens, not where things go wrong. In our measurements, hunks with a lot of new code matched later fixes hardly more often than chance. That is why the spots to read are always part of the picture.

### Very large PRs

![Overview of a very large pull request without an agent: in the tree, almost the entire bar of the largest directory stands for deleted files, and only 535 of 11,428 lines are source code](images/overview-rules-only.png)

[denoland/deno#37096](https://github.com/denoland/deno/pull/37096) changes 11,428 lines in 102 files. GitHub shows this as +724 and −10,704. Here you can see right away that 92% of the lines are in fully deleted files and that 535 lines of source code and configuration remain. This picture needs neither an agent nor language analysis, so it also works for a project like this one, which is mostly written in Rust. The three required spots come from the built-in rules for critical paths. They are the minimum and do not replace reading the 535 lines.

This is the real page from milestone 1. The other pictures on this page still show the first draft with a flat list of groups.

### Bars or map?

For comparison, the Excalidraw example also exists as a [change map](images/change-map.svg), where every file is an area. It shows individual large files better. But a test file stands out the most, small groups disappear, and there is no room for sentences or the review state.

**Proposed:** Bars are the default. The map could come later as a view for files, if at all.

### Interface rules (proposed)

- The picture is the navigation. Clicking a bar opens the group, and clicking an orange mark opens the spot.
- Nothing disappears silently. Collapsed parts stay visible as a gray area with their line count.
- Every color has a meaning: amber for new files, blue for changed files, outlines for the two places of a moved file, gray for deleted files, dark red for spots to read. The first picture still uses the colors of the first draft. Text or shape says the same thing again.
- Each group starts with one sentence. More text only appears after opening it.
- Everything works by keyboard, in light and dark mode. The same bars are available as text for the terminal and PR comments.

### How to tell whether it is usable (proposed)

- **First-look test:** The developer can name the purpose, the main focus and the first spot to read of pull requests they have not seen. Time is no longer measured, but it should take about a minute rather than ten seconds (decided on December 30, 2026). The overview only helps people who know the project. For a pull request they know, the picture shows the right focus. This does not show whether others understand it, so the test is repeated with anyone who joins later.
- **Comparison with GitHub:** The developer reviews two similar PRs, one in GitHub and one here. An agent plants bugs beforehand without revealing them. We measure the time and how many of them are found. Being faster only counts if they do not miss more.

## Topics instead of roles

The direction is decided, the details are proposed.

A topic such as API, data, performance or security describes the change, not the person. Reviewers choose one or more. Matching groups and spots move to the front. The rest steps back but is still counted.

The starting depth is separate from this. Someone who knows the project well might start with the symbols. A role would then be at most a saved selection of topics.

## Review state and return to GitHub (proposed)

- The state is tied to the content of the change without line numbers, not to the commit. After a rebase, only what really changed is open again.
- Comments go to GitHub together as one review, and only after explicit approval.
- The review includes a line that says how deep each group was reviewed.
- At first, everything is stored locally only.

## Operation and security

**Decided:**

- `npx review-tool github:owner/repository#184` also works for other people's repositories, without anyone there installing anything.
- A PR only provides data.
- In CI, analysis and publishing are separate.
- Project rules come from the default branch, never from the pull request under review. Otherwise it could turn off its own required spots. Reviewers can add personal rules on their computer.
- Hosting, AI provider and platform remain replaceable.

**Proposed:**

- The tool does not run any code from the PR.
- Text in the PR can contain instructions to the agent. The agent therefore gets no write access, and its findings are always suggestions.
- Sign-in uses `gh`. A separate server is not needed at the start.
- Without an agent, nothing leaves the computer except the requests to GitHub. With an agent, code goes to the chosen AI provider, and the tool says so before the first run.

## Roadmap (proposed)

Every milestone delivers something that can be tried out. There are no dates because it is still open how much time is available.

| Milestone | Result | Done when |
|---|---|---|
| **0. Test the picture** (done) | Overviews made from real PRs, as throwaway pages | the first-look test succeeds |
| **1. Overview from rules** (built, test passed by the project owner on December 31, 2026, real Safari not checked) | A local command shows composition, a tree of the changed directories and required spots. For any language, without AI | the totals match GitHub for 100 arbitrary public PRs, and the test also succeeds with the real interface |
| **2. Groups and spots from the agent** | Core idea, groups, sentences and spots with reasons in a fixed JSON format | every change is assigned exactly once, no required spot is missing, and on new PRs the selection matches more later fixes than the best rule alone |
| **3. Symbols for TypeScript** | Changed interfaces, related tests, usage outside the diff | the 26 files that still use the old function appear in the Excalidraw example |
| **4. Review state and return to GitHub** | Stored depth, handling of rebases, one review sent to GitHub | only files that really changed are open again after a rebase (median in our measurements: 5 instead of 261) |
| **5. Topics and teams** | Topics, project rules, analysis in CI, hosting if needed | a second project uses it without changing the tool |

**Checkpoint after milestone 2:** The developer compares Adaptive Review with CodeRabbit Explain on the same PRs, and on a Mac also with Patchdesk. If there is no clear advantage, using or contributing to one of those tools is the better choice.

**Deliberately later:**

- Image comparison for assets: interesting, but probably the hardest part (decided).
- Guided tour: just a reading order through the same groups (decided).
- GitLab, MCP and more languages for the symbols.
- Combining identical changes across many files. In our measurements, this mattered in only 5 of 55 PRs.

## Open decisions

| Question | Recommendation | Needed for |
|---|---|---|
| Are bars the default picture? | Yes, as bars in a directory tree (decided), with the map as an option later | Milestone 0 |
| Who tests? | The developer alone for now (decided), others when they join | Milestone 0 |
| Public or internal? | Public under GPL-3.0-or-later, so that reviewers can check the source (decided) | Milestone 1 |
| Interface language? | English, with the agent's texts in the reviewers' language | Milestone 1 |
| Which agent first? | The one the reviewers already use. The tool only reads the JSON | Milestone 2 |
| First language for the symbols? | TypeScript | Milestone 3 |
| Name? | `adaptive-review`, also on npm (decided) | Publication |

## Evidence

All measurements are samples from public repositories, using simple heuristics. They support the direction but prove nothing. The composition data comes from PRs from November and December 2026, the rebases from August to November 2026, and the fixes from 2025 and 2026. The scripts are not in this repository.

| Observation | Basis | Limitation |
|---|---|---|
| The median PR is only 42% source code | 94 PRs with at least 8 files from 12 repositories | Classified by file path |
| Five files hold a median of 86% of the changed source lines | 55 of these PRs, with at least 8 source files | same as above |
| In 12 PRs, at least a fifth of the lines are in deleted files | 94 PRs | same as above |
| Hunks with a lot of new code match later fixes in 49% and 51% of PRs, chance does in 47% and 52% | 222 PRs in two samples, reading a quarter of the source lines in each PR | A "fix" is derived from later PRs that name the first one as the cause |
| An agent matches 75%, the best single rule 63%, chance 52% | 24 PRs, otherwise as above | Very small sample. The lead over the rule is not certain, and the model might know later versions |
| 23% to 29% of fixes are neither on nor directly next to a line of the PR | 476 pairs of PR and fix, 297 of them clear bug fixes | same as above |
| After a rebase, the simple comparison shows a median of 261 files, while only 5 really changed | 27 PRs | only PRs with a force-push |

So the spots to read also miss bugs. In the Excalidraw example, the eleven spots would not have shown the open follow-up [excalidraw/excalidraw#12934](https://github.com/excalidraw/excalidraw/pull/12934). Only the usage outside the diff hints at it. The maintainers have not yet confirmed whether it is a bug.
