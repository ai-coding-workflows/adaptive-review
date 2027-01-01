# Proposal

## Why

The project only exists on one computer. Others can neither try it nor see what it does. A public repository with examples on a website lets people judge the overview before they install anything.

## What Changes

- **The source is public** at `ai-coding-workflows/adaptive-review` on GitHub.
- **It is free software** under GPL-3.0-or-later.
- **A website shows real overviews** of four public pull requests, created by the tool whenever the website is published.
- **The tool runs without a manual build,** straight from the GitHub repository with `npx`.
- **Every push is tested,** and the website is only published if the tests pass.

Out of scope: a release on npm, and a ready-made action for the CI of other projects.

## Capabilities

### New Capabilities

- `demo-site`: a static website with example overviews
- `installation`: running the tool from its repository

### Modified Capabilities

None.

## Impact

- New: `scripts/build-site.ts`, `.github/workflows/ci.yml`, and a `prepare` script in `package.json`.
- The overview itself does not change.
