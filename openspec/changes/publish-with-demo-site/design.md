# Design

## Decisions

- **Live data instead of the recordings:** The recordings in `test/data/` only contain the directories a pull request touches. Overviews made from them would state a wrong number of project files. The website therefore loads the pull requests from GitHub when it is built, which also tests the tool with real answers. All four pull requests are closed or merged, so they hardly change.
- **Unmodified output:** Each example is exactly the page that the command creates. Nothing is added for the website.
- **Numbers come from the overview:** The start page takes titles and numbers from the same data as the examples, so that they cannot contradict each other.
- **No scripts and no requests:** The start page follows the same policy as the overview page.
- **`prepare` builds the tool:** npm runs this script when it installs from a Git repository. `dist/` therefore stays out of the repository.
- **Separate jobs:** Only the job that publishes the website may write to GitHub Pages. The tests run with read access.

## Risks

- npm 12 blocks packages from Git repositories by default. The documented command therefore allows it for this one call with `--allow-git=root`. A release on npm would make the option unnecessary.
- `npx` from a Git repository always takes the newest state of `main` and builds it, which takes longer than a package from npm. A release on npm solves both later.
- If GitHub does not answer, the website is not published and the previous version stays online.
- The descriptions in the examples are texts by other authors. They were public before, and each example links to its source.
