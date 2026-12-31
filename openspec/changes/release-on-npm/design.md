# Design

## Decisions

- **Trusted publishing instead of a token:** npm accepts the identity of the workflow, so the repository stores no secret. npm also records which commit and workflow created the package.
- **The tag must match `package.json`,** otherwise nothing is published.
- **No artifacts and no cache in the release workflow:** npm builds the package during publication.
- **One day for the page of the action:** This is the shortest time GitHub allows.

## Risks

- npm deletes a new trusted publisher if nothing is published with it within two days. It must therefore be set up shortly before the second version, not together with the first.
- Between merging and the first publication, the documented command does not work. Both should follow each other directly.
