# Proposal

## Why

Reviewers have to run the command themselves for every pull request. A project that wants the overview for all of its pull requests needs a way to create it in GitHub Actions, without giving the tool more rights than reading.

## What Changes

- **A GitHub Action creates the overview for a pull request.** A project adds one short workflow file.
- **The result is in the summary of the run,** with a link to the complete page as an artifact.
- **It only informs.** What the overview contains never makes the run fail.

Out of scope: comments in the pull request, because they need write access, and rules of the project itself.

## Capabilities

### New Capabilities

- `github-action`: the overview in GitHub Actions

### Modified Capabilities

None.

## Impact

- New: `action.yml` and `scripts/action.ts`. `README.md` describes the use, and the project uses the action for its own pull requests.
- The command and the overview do not change.
