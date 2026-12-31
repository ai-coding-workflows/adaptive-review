# Adaptive Review

Shows what a GitHub pull request consists of before you read its lines: how large it is, where it concentrates, what is new, changed, moved or deleted, and which files need to be read line by line.

This is a small research project, and feedback is welcome: [open an issue](https://github.com/ai-coding-workflows/adaptive-review/issues) and say what helped or misled you.

It is an early version (milestone 1 in [docs/concept.md](docs/concept.md)) and works with fixed rules, without AI.

![Overview of a pull request with 102 files](docs/images/overview-rules-only.png)

**[See examples in your browser](https://ai-coding-workflows.github.io/adaptive-review/)**

## Use

You need [Node.js](https://nodejs.org) 24 or newer and the [GitHub command-line tool](https://cli.github.com), signed in with `gh auth login`.

```bash
npx adaptive-review https://github.com/denoland/deno/pull/37096
```

To have it as the command `adaptive-review`, which the rest of this page uses, install it:

```bash
npm install --global adaptive-review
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
| `--rules <file>` | Uses this [rules file](#rules) in place of the project's |
| `--help`, `--version` | Shows the help or the version |

If your browser may not read the system's temporary directory, use `--out`.

The command ends with status 0 on success, 1 if the overview could not be created, and 2 if the input is wrong.

## Rules

Some files should be read line by line, because a mistake there is especially costly. The overview marks them and says why.

### Built-in rules

| Rule | Matches |
|---|---|
| CI and release workflows | `.github/workflows/`, `.github/actions/`, `.gitlab-ci.yml`, `Jenkinsfile`, `azure-pipelines.yml`, `.circleci/` |
| Review control | `CODEOWNERS`, `.gitattributes`, `.github/adaptive-review.json` |
| Agent instructions | `CLAUDE.md`, `AGENTS.md`, `SKILL.md`, `.mcp.json`, and directories such as `.claude` or `.cursor` |
| Git hooks | `.husky`, `.githooks`, `lefthook.yml`, `.pre-commit-config.yaml`, and files named like a Git hook |
| Access control | source files with words such as auth, oauth, permission, password or secret in their path |
| Security and cryptography | source files with crypto, cryptography, security, encryption or signing in their path |
| Data migrations | source files with migration in their path |
| Payments | source files with payment or billing in their path |

### Your own rules

Describe your project in `.github/adaptive-review.json`:

```json
{
  "$schema": "https://ai-coding-workflows.github.io/adaptive-review/rules.schema.json",
  "areas": [
    { "name": "Frontend", "paths": ["packages/web/**"] },
    { "name": "Backend", "paths": ["packages/api/**", "packages/db/**"] }
  ],
  "readLineByLine": [
    { "name": "Pricing", "paths": ["packages/api/pricing/**"], "reason": "A mistake here costs money." }
  ]
}
```

- **`areas`** adds a table that shows how much of a pull request belongs to each part of the project. A file counts for the first area that matches.
- **`readLineByLine`** adds files to read line by line. Your rules add to the built-in ones and cannot switch them off.
- **`$schema`** lets editors complete the file and point out mistakes. The tool does not load this address.

| Source | Place | Applies to |
|---|---|---|
| Project | `.github/adaptive-review.json` in the default branch | everyone, also the action |
| Personal | `~/.config/adaptive-review/rules.json`, on Windows `%APPDATA%\adaptive-review\rules.json` | every pull request you open |
| Local file | `--rules <file>` | this call, in place of the project's file |

The project's file always comes from the default branch, usually `main`. A pull request therefore cannot change the rules it is reviewed with. Try out a change before you merge it:

```bash
adaptive-review "github:owner/repository#184" --rules .github/adaptive-review.json
```

**Paths** work like in `.gitattributes`: `src/web/**` matches everything in a directory, and `*.sql` matches file names in every directory. A file may have up to 64 KB and 300 patterns.

**Generated files** do not need a rule. Mark them in the `.gitattributes` file in the root of your project, and they no longer count as source:

```
reports/*.json linguist-generated
```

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

For every pull request, the summary of the run shows the overview as text. The action only informs: Required spots do not make it fail.

- `@main` always uses the newest state. To decide yourself when it changes, put the full hash of a commit there instead.
- To also get the complete page, set the input `store-page` to `true`. The summary then links to it, everyone who can read the repository can open it, and GitHub deletes it after one day. The output `page-url` is its address.
- To choose a pull request yourself, set the input `pull-request` to its address.
- Runners of your own need the GitHub command-line tool. GitHub Enterprise Server is not supported.

## What it does with your data

- It only reads from GitHub, through `gh` and with your existing sign-in. It never sees your token and sends nothing anywhere else.
- It never checks out the repository and never runs anything from it. The pull request only delivers data.
- The page contains no scripts and sends no requests. It is stored in a private temporary directory that only you can read.

## Limits

- The built-in rules only know a few critical areas and English names. Add [your own](#your-own-rules). If no rule matches, this does not mean that there is nothing to check.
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

To release a new version, run `npm version patch` (or `minor`) and push the commit and its tag. The workflow `release.yml` publishes it on npm.

After an intended change of the text output, `UPDATE=1 npm test` writes the expected files again. Changes to the product are planned with OpenSpec in `openspec/`.

## License

Copyright (C) 2026 Stefan Kaufmann. Adaptive Review is free software under the [GNU General Public License](LICENSE), version 3 or any later version. It comes without any warranty.
