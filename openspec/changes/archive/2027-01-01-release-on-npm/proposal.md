# Proposal

## Why

npm 12 blocks packages from Git repositories unless the user allows them for each command. A package on npm runs with a plain `npx adaptive-review`, starts faster because it is already built, and has fixed versions.

Stored files should also be few and short-lived. The action kept a page for every run for about 90 days, whether anyone opened it or not.

## What Changes

- **The package can be published on npm** as `adaptive-review`. It contains only the built code, the README, the license and `package.json`.
- **A version tag publishes a new version** from GitHub Actions, without a stored token and without artifacts. The project owner publishes the first version by hand, because npm only accepts this setup for existing packages.
- **The action stores the page only on request,** with the input `store-page`, and for one day. The summary of the run stays.
- **README and website name the shorter command.**

## Capabilities

### New Capabilities

- `npm-package`: content and publication of the package

### Modified Capabilities

- `github-action`: The page is only stored on request. This capability is not archived yet, so its specification is changed in place in `add-github-action`.

## Impact

- New: `.github/workflows/release.yml`. Changed: `package.json`, `action.yml`, `README.md`, the start page of the website.
- Workflows that rely on the page of the action have to set `store-page: true`.
