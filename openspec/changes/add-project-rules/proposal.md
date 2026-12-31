# Proposal

## Why

The built-in rules only know a few critical areas and English names. Every project has places that nobody outside knows: pricing logic, a protocol, a directory that another team owns. Reviewers also think in areas such as frontend, backend and tooling, but the overview only knows directories. Today neither can be described anywhere.

## What Changes

- **A project can describe itself in a rules file,** `.github/adaptive-review.json`. It names areas, and paths that have to be read line by line, each with a reason. Everyone who opens the overview gets these rules, also in the GitHub Action.
- **The file always comes from the default branch,** usually `main`. The version in the pull request under review never counts.
- **Reviewers can have a personal rules file** on their computer. It applies to every pull request they open, also in projects that do not use this tool.
- **`--rules <file>` tries out a local file** in place of the one from the project, before it is merged.
- **A JSON Schema describes the format.** A rules file can name it in `$schema`, so that editors complete and check it. The schema is published on the website.
- **Rules only add.** No file can switch off a built-in rule or a rule from another file.
- **The overview says where rules come from,** and warns if a file is invalid.
- **The README lists the built-in rules** and explains the rules file and the marks in `.gitattributes`, which are both missing there today.

Out of scope: filtering by area, own rules for generated files (`.gitattributes` does that), rules that look at the content of a change, and switching off built-in rules.

## Capabilities

### New Capabilities

- `project-rules`: sources, format and effect of rules files

### Modified Capabilities

- `required-spots`: The rules may now come from the default branch as well. The pull request still cannot change them.

## Impact

- Loading needs two more requests to GitHub: for the newest commit of the default branch, and for the file. The page, text and JSON get a part for areas and the origin of rules. `formatVersion` stays 1, because fields are only added.
- New: the schema, and a new option of the command. No new dependencies at run time, only a schema library for the tests.
- `add-rule-based-overview` has to be archived before this change, because this change modifies its specification.
