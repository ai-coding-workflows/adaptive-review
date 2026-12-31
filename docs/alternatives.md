# Alternatives to Adaptive Review

As of December 29, 2026. For seven open-source tools, the source code was read, although for Plannotator only the part for guided reviews. The information on the cloud services comes from the vendors' documentation. None of the tools has been tried in daily work. The [concept](concept.md) describes what Adaptive Review itself is meant to become.

## Summary

The basic idea of reading a PR from the top down already exists. Two tools come closest:

- **CodeRabbit Explain**, a cloud service with an overview, layers, files and line ranges. It also shows effects outside the diff.
- **Patchdesk**, an open-source macOS app with changed interfaces, call chains and a bar by file type.

If you need a finished tool today, try these two first. Adaptive Review is worthwhile if the combination matters: local and open source, an overview that also works without AI, required spots from fixed rules, and a review state that records the depth reached.

## When another tool is a better fit

| Situation | Better fit | Why |
|---|---|---|
| Ready to use right away, a cloud service is fine | [CodeRabbit Explain](https://docs.coderabbit.ai/explain.md) | Levels, image comparison and comments are ready and free for public repositories. Effects outside the diff are available from the Advanced plan |
| Bugs should be found automatically | CodeRabbit, [Copilot code review](https://github.blog/changelog/2026-08-27-copilot-code-review-resolution-reasons-and-expanded-capabilities/), [Devin Review](https://docs.devin.ai/work-with-devin/devin-review.md) | That is what they are built for. Adaptive Review helps people understand |
| The PRs are small | [GitHub](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request) | With only a few files, the overview is already there |
| Large PRs can be avoided | [Stacked PRs in GitHub](https://docs.github.com/en/pull-requests/get-started/about-stacked-prs) or [Graphite](https://graphite.com/pricing) | Several small PRs are easier to review than one large, well-explained one |
| Checking your own agent's changes before there is a PR | [Plannotator](https://github.com/backnotprop/plannotator) | Annotations go straight back to the agent |
| Many rounds and strict tracking | [Reviewable](https://docs.reviewable.io/files) | State per person, file and revision, even after a rebase |
| Reviewing on a Mac, with Codex CLI or Pi CLI available | [Patchdesk](https://github.com/kwanpham2195/patchdesk) | Closest to the idea among the open-source tools |
| The team works in Linear | [Linear Guides](https://linear.app/docs/reviews) | Explained sections next to the diff, from the Basic plan |
| The diff is mostly reformatted or moved code | [SemanticDiff](https://semanticdiff.com/github), [difftastic](https://github.com/Wilfred/difftastic) | They compare the structure instead of the lines |
| Comparing user interfaces or images | [Argos](https://argos-ci.com/pricing), [Chromatic](https://www.chromatic.com/pricing) | Image comparison with approval. In Adaptive Review, this deliberately comes later |
| Understanding a single PR thoroughly | [explain-diff](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524) skill | Background, core idea, code and a quiz on one page, without a new tool |
| GitLab is needed | CodeRabbit, Devin Review, Plannotator, [Wingdiff](https://github.com/HartBrook/wingdiff) | They already support GitLab |

## Comparison

| Tool | Operation and price | Levels before the diff | Without AI | Picture of the distribution | Remembered state |
|---|---|---|---|---|---|
| **Adaptive Review** (planned) | local, open source | overview, groups, symbols, lines with a reason | yes, overview and required spots | bars per group with spots to read | depth reached, also after a rebase |
| **GitHub** | cloud | none, Copilot summary on request | yes | numbers per file | file, until it changes |
| **CodeRabbit Explain** | cloud, public repositories free, otherwise per review | overview, layers, files, line ranges | no | numbers | file, per analysis run |
| **Devin Review** | cloud, 14-day trial, then credits | overview, groups | diff only | numbers, without tests and generated code | file |
| **Linear Guides** | cloud, from Basic | sections, core first | diff only | numbers, without tests and docs | file |
| **Reviewable** | cloud or self-hosted, public and private personal repositories free | file groups by custom rules | yes | matrix of files and revisions | person, file and revision, also after a rebase |
| **Patchdesk** | local, macOS, MIT | brief with interfaces and calls, chapters | diff and bar only | bar by file type for the whole PR | comparison since the review, not after a force-push |
| **pulls.review** | browser, CLI and GitHub Action, MIT | group, subgroup, file | yes, by file type | numbers per group | file, tied to its content |
| **Plannotator** | local, MIT or Apache-2.0 | chapters | diff only | numbers per file and folder | chapter |
| **Stage** | local, MIT, plus a cloud service | introduction, chapters, key change | no | numbers per chapter | chapter and file |
| **Wingdiff** | local, MIT | tour, stop, cited claim | diff only | numbers | comparison since the review, does not survive a rebase |
| **marrow** | local, MIT | overview, intent, file | yes | bar showing how much of the diff remains | file, tied to its diff |
| **LaReview** | local, Apache-2.0 | flow, task, file | no | numbers | task |

## What is already solved and what is not

None of this alone would be a reason to build a separate tool:

- Almost all of them offer groups by intent instead of a file list.
- CodeRabbit and Patchdesk show effects outside the diff.
- Reviewable keeps the state across a rebase. With pulls.review and marrow, this mostly works only for files that the target branch has not changed as well.
- Patchdesk has a bar by file type.

Not found in the tools examined or in their documentation:

- required spots from rules that the agent cannot remove
- the depth reached as a stored state, such as "reviewed to symbols"
- the distribution per group together with the spots to read in one picture
- topics for filtering groups and spots (Patchdesk does at least report themes such as security or stored data)

The cloud services may still offer more than is documented.

## Build, contribute or use?

**Recommendation:** Start small with milestones 0 to 2 of the [roadmap](concept.md#roadmap-proposed). Then compare with CodeRabbit Explain on the same PRs, and on a Mac also with Patchdesk. Without a clear advantage, using or contributing to an existing tool is the better choice.

- **Reuse:** There is no need to build a diff viewer. [`@pierre/diffs`](https://www.npmjs.com/package/@pierre/diffs) (Apache-2.0) is used by pulls.review, Stage, Patchdesk and Plannotator. Patchdesk's classification by file type (MIT) is a good model for the top bar.
- **Contribute:** pulls.review already has an interface for analyses without a model, but its groups consist of whole files. Patchdesk is closer in content, but it only runs on macOS and needs a model for the brief.
- **Biggest risk:** CodeRabbit is expanding the same idea quickly, and GitHub is currently reworking its PR view. Either of them could close the gap.

## Individual tools

### CodeRabbit Explain

Called "Change Stack" until recently. It splits a PR into layers in reading order. Below them are files and line ranges with summaries. The vendor's reasoning is [similar to this concept](https://coderabbit.ai/blog/code-is-no-longer-the-bottleneck-understanding-is): each level answers its own question and leads back to the code.

Limits for our purpose: A model creates the layers, so a new run may split them differently. Excluded files are missing from the layers and from the counts. The view of effects outside the diff is part of the [Advanced plan](https://docs.coderabbit.ai/management/plans.md).

### Patchdesk

The "brief" shows changed calls, states and interfaces, and where they occur outside the diff. Fixed rules report things such as public interfaces, stored data or weakened tests.

Limits: The brief needs a model run, the rule reports do not lead to lines, and the diff opens fully expanded. With 9 stars, the project is very small.

### Plannotator

With about 17,900 stars, it is the best-known open-source review tool in this comparison. It is mainly an interface for commenting on agents' plans and diffs. On request, an agent sorts the change into chapters, with the most important first.

Limits: According to the [vendor](https://plannotator.ai/code-review), you still read every line, and the agent only puts them in order. Chapters consist of whole files.

### pulls.review

It runs in the browser without installation. Groups by file type are created without a model, groups by intent with one. The diff follows directly below the group. There is no level for interfaces and no view for the next review round.

### Reviewable

The strongest tool for long reviews with several people. It works at file and line level and does not explain anything. For images, it refers to GitHub.

### Devin Review and Linear Guides

Both show an overview first and then explained groups. Devin detects moved code and leaves tests and generated code out of the line count by default. It opens public PRs without an account. Linear Guides are only worthwhile if the team already works in Linear.

### Wingdiff, Stage, LaReview, marrow and Jev

- [Wingdiff](https://github.com/HartBrook/wingdiff) leads through the PR as a tour and rejects any claim that does not point to lines. Good for an introduction. A tour like this could also be an add-on here.
- [Stage](https://github.com/ReviewStage/stage-cli) has your own agent write chapters. Without that run, nothing opens.
- [LaReview](https://github.com/puemos/lareview) turns the PR into tasks with a risk level. It does not work without an agent either.
- [marrow](https://github.com/srtfisher/marrow-review) uses fixed rules to collapse unimportant parts and states the reason. Of these five, it is closest to the hybrid approach.
- [Jev](https://github.com/egma-ai/jev-code-reviewer) ranks changes from P0 to P2 and only opens P0. By default, it only analyzes the first twelve changes. For Jev, only the description was read.

### GitHub

The baseline for every comparison, because everyone already has it. It offers a file tree, filters and a check mark per file. The [Copilot summary](https://docs.github.com/en/copilot/responsible-use/pull-request-summaries) is created on request, does not update itself, and skips files with more than 400 changed lines. The [new overview page](https://github.blog/changelog/2026-11-19-improvements-on-the-pull-request-overview-in-public-preview) focuses on merge status and comments, not on the change itself.
