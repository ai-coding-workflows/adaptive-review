# Design

## Decisions

- **Composite action without installation:** The tool has no runtime dependencies, and Node.js 24 runs its TypeScript directly. The action needs neither `npm install` nor a built file in the repository.
- **One entry point for both outputs:** `scripts/action.ts` loads the pull request once and creates the page and the summary from it, so that they cannot show different states.
- **`pull_request` instead of `pull_request_target`:** Reading is enough, so the action also suits pull requests from forks. It never checks out the pull request.
- **The summary is preformatted text:** It is the output of `--text` in a `<pre>` block. Everything from the pull request is escaped, so that a title or a file name cannot add its own content to the summary.
- **The page is only stored on request and for one day,** because most readers only need the summary.
- **It is uploaded as a single HTML file,** without a ZIP archive, and named after the pull request.
- **Inputs reach the shell as environment variables,** never as part of a command.

## Risks

- GitHub rejects a summary above 1 MB. The action shortens it and says so.
- The action installs Node.js 24 for the rest of the job. The documentation therefore uses a job of its own.
- `upload-artifact` does not support GitHub Enterprise Server, and the tool itself only reads from github.com.
