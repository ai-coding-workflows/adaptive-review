# Adaptive Review

Shows what a GitHub pull request consists of before you read its lines: how large it is, where it concentrates, what is new, changed, moved or deleted, and which files need to be read line by line.

This is an early version (milestone 1 in [docs/concept.md](docs/concept.md)). It works with fixed rules and without AI.

![Overview of a pull request with 102 files](docs/images/overview-rules-only.png)

**[See examples in your browser](https://ai-coding-workflows.github.io/adaptive-review/)**

## Use

You need [Node.js](https://nodejs.org) 24 or newer and the [GitHub command-line tool](https://cli.github.com), signed in with `gh auth login`.

```bash
npx --allow-git=root github:ai-coding-workflows/adaptive-review https://github.com/denoland/deno/pull/37096
```

`npx` downloads and builds the tool on the first run. npm 12 only installs from Git repositories with `--allow-git=root`, which applies to this one command. To have it as the command `adaptive-review`, which the rest of this page uses, install it:

```bash
npm install --global --allow-git=root github:ai-coding-workflows/adaptive-review
```

The page opens in your browser. The short form needs quotes, because some shells treat `#` as a special character:

```bash
adaptive-review "github:denoland/deno#37096"
```

| Option | Effect |
|---|---|
| `--text` | Prints the overview as text |
| `--json` | Prints the complete overview as JSON, described in [docs/json-format.md](docs/json-format.md) |
| `--out <file>` | Writes the page to this file and does not open it |
| `--help`, `--version` | Shows the help or the version |

If your browser may not read the system's temporary directory, use `--out`.

The command ends with status 0 on success, 1 if the overview could not be created, and 2 if the input is wrong.

## Use in GitHub Actions

Add this file to your repository as `.github/workflows/adaptive-review.yml`:

```yaml
name: Adaptive Review
on: pull_request
permissions:
  contents: read
  pull-requests: read
jobs:
  overview:
    runs-on: ubuntu-latest
    steps:
      - uses: ai-coding-workflows/adaptive-review@main
```

For every pull request, the summary of the run shows the overview as text and links to the complete page. The action only informs: Required spots do not make it fail.

- `@main` always uses the newest state. To decide yourself when it changes, put the full hash of a commit there instead.
- Everyone who can read the repository can open the page. GitHub deletes it after the time set for artifacts, usually 90 days.
- To choose a pull request yourself, set the input `pull-request` to its address. The output `page-url` is the address of the page.
- Runners of your own need the GitHub command-line tool. GitHub Enterprise Server is not supported.

## What it does with your data

- It only reads from GitHub, through `gh` and with your existing sign-in. It never sees your token and sends nothing anywhere else.
- It never checks out the repository and never runs anything from it. The pull request only delivers data.
- The page contains no scripts and sends no requests. It is stored in a private temporary directory that only you can read.

## Limits

- The rules for required spots only know a few critical areas and English names. If no rule matches, this does not mean that there is nothing to check.
- GitHub lists at most 3,000 files per pull request. The overview says what is missing.
- For very large repositories, GitHub does not deliver the complete project. The overview then has no file sizes and no unchanged neighbors.

## Development

After cloning the repository, `npm install` also builds the tool. Run it with `node dist/cli.js`.

| Command | Effect |
|---|---|
| `npm test` | Runs the tests, without network |
| `npm run check` | Checks the types |
| `npm run compare` | Compares the overview with GitHub's totals for 100 public pull requests ([result](docs/acceptance/results.md)) |
| `npm run site` | Creates the website with the examples in `site/` |
| `npm run record -- owner/repository#1` | Records test data from GitHub |

After an intended change of the text output, `UPDATE=1 npm test` writes the expected files again. Changes to the product are planned with OpenSpec in `openspec/`.

## License

Copyright (C) 2026 Stefan Kaufmann. Adaptive Review is free software under the [GNU General Public License](LICENSE), version 3 or any later version. It comes without any warranty.
