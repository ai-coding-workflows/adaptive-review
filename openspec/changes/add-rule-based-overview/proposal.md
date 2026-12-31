# Proposal

## Why

Large pull requests are hard to grasp. GitHub shows two totals and a file list, but not how much of the change is real source code, where it concentrates, how it fits into the project, or which files deserve a closer look. Milestone 1 of the roadmap in `docs/concept.md` answers these questions with fixed rules. It works for any programming language and without AI, and it gives milestone 2 a baseline that an agent has to beat.

## What Changes

- **A local command opens an overview of a GitHub pull request.** `adaptive-review github:owner/repository#184` or the pull request's URL is enough. Nobody has to install anything in the reviewed repository.
- **The overview shows what the change is made of:** source, tests, deleted files and everything else, in changed lines.
- **It tells new files from changed ones,** for the whole pull request and for each directory. A new package looks different from edits to existing code.
- **It shows file sizes where lines cannot be counted,** for example for images and 3D models.
- **It shows where the change concentrates:** a tree of the project's directories, with bars for changed lines. It starts with about ten rows and opens in place down to single files. Docs, assets and generated files have their own branch with its own scale, so that they cannot hide the code.
- **It shows the surroundings on demand:** each directory says how many unchanged neighbors it has, and names them after a click.
- **It lets reviewers follow moved files** from their old to their new directory.
- **It keeps the author's description at hand,** closed at first, because reviewers have usually read it in the pull request.
- **It shows required spots:** files that a built-in rule marks for line-by-line reading. Each has a reason and a link to the GitHub diff.
- **The totals match GitHub.** If GitHub does not deliver all data, the overview says what is missing.
- **The same overview is available as text for the terminal and as JSON.**
- **The pull request is only data.** The command checks nothing out and runs nothing from it. Titles and file names cannot run code or fake the display.

Not part of this change:

- anything that needs an agent, such as functional groups, explanations or suggested spots
- symbols, usage outside the diff, and showing the diff itself
- stored review state and comments to GitHub
- topics and project-specific rules
- GitLab and GitHub Enterprise Server
- publishing the package

**Known limits of the rules:**

- They are narrow on purpose. In a sample of 94 public pull requests, they marked required spots in 21. For the others, the overview shows composition and tree and says that no rule matched.
- They mark places where a mistake is costly, not places where a mistake is likely. In our measurements, classic risk rules found later bugs no better than chance. Finding likely mistakes is the agent's job in milestone 2.

## Capabilities

### New Capabilities

- `pull-request-data`: which pull requests can be opened, what is read from GitHub, and how the overview stays complete and safe
- `change-composition`: how every changed file is assigned to source, tests, deleted files or other
- `change-tree`: how the changed files are arranged along the project's directories, what is visible at first, and which unchanged neighbors are shown
- `required-spots`: which files must be read line by line, and why
- `overview-report`: how the overview is presented as a page, as text and as JSON

### Modified Capabilities

None. The project has no specs yet.

## Impact

- **Code:** This is the first source code of the project, a TypeScript command-line tool for Node.js 24 or newer.
- **External systems:** read-only requests to the GitHub REST API through the `gh` command-line tool, which must be installed and signed in.
- **Dependencies:** none at runtime.
- **People:** The milestone is done when the ten-second test succeeds with the real page. The project owner runs it alone, as described in `docs/ten-second-test/README.md`.
- **Order:** Milestone 0 tests the picture before it is built. It has already replaced the flat list of groups with the tree. Further results can still change the layout.
- **Assumptions:** The interface is in English, as recommended in the concept. The name `adaptive-review` is a working title. The license is undecided, so the package stays private and unpublished in this change.
