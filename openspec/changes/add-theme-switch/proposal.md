# Proposal

## Why

The pages follow the light or dark setting of the system. Reviewers sometimes want the other one for a single page, for example for a screenshot or in bright light.

## What Changes

- **A small switch at the top right** of the overview and of the website's start page turns light into dark and back. It starts with the setting of the system.
- **It works without a script,** so the pages stay free of them. The choice is therefore not stored and does not carry over to other pages.

## Capabilities

### New Capabilities

- `theme-switch`: choosing between light and dark on a page

### Modified Capabilities

None.

## Impact

- `src/style.ts`, `src/page.ts` and `scripts/build-site.ts`. No new dependencies.
