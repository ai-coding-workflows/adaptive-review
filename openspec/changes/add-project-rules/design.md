# Design

## Format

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

Every key is optional, but each entry needs all of its fields. JSON needs no new dependency, and editors support its schemas without an extension.

## Decisions

### Three sources

| Source | Place | Applies to |
|---|---|---|
| Project | `.github/adaptive-review.json` in the default branch of the reviewed repository | everyone, also the action |
| Personal | `adaptive-review/rules.json` in `$XDG_CONFIG_HOME`, otherwise in `~/.config`, on Windows in `%APPDATA%` | this computer |
| Local file | `--rules <file>` | this call, in place of the project's file |

- **The default branch, not the target branch:** Usually both are `main`. But a pull request can also target another branch that its author controls, and could bring its own rules that way. For a pull request from a fork, the file comes from the repository that receives it.
- **`--rules` replaces only the project's file.** The result then shows what everyone will see after the merge. The personal file still applies, and its spots are labeled, so they cannot be confused.
- **The action never reads a personal file.** It gives the same result for everyone.

### Rules only add

A file can match rules from all sources. It is still one required spot, and lists each rule with its origin: built in, project, personal, or the name of the local file. Rules with the same name stay separate.

The rules file is itself covered by the built-in rule "Review control", so a change to it is a required spot.

### Areas

- **Each changed file belongs to one area,** the first that matches. The numbers of all areas then add up to the total. Files without an area are listed as "Everything else".
- **A moved file counts for its new path.** Required spots check both paths, as the built-in rules do.
- **Areas are defined by one file only:** the local or project file if it has any, otherwise the personal one. Mixing two sets would give numbers that nobody can explain.
- **The overview shows one row per area** with changed lines, files and required spots, above the tree. Without areas, nothing changes.

### Patterns

They work like in `.gitattributes`, with the matching that already exists: `*` stays within a directory, `**` crosses directories, and a pattern without `/` matches a file name in any directory. The existing matcher never turns a pattern into a regular expression, so no pattern can make the tool slow. Unlike in `.gitattributes`, a pattern that ends with `/` is an error with a hint to use `/**`, because it would silently match nothing.

A file without countable changes, such as an image, also becomes a required spot if a rule names it. Only a move within the paths of a rule does not count, because nothing there has to be read.

### Schema

- **One file, `schema/rules.schema.json`,** is the description of the format. The website serves it at a fixed address, and every release only adds to it.
- **The tool checks files itself,** without a schema library. A test runs the same valid and invalid examples against both, so that they cannot drift apart. The library for this test is a development dependency only.
- **The tool never loads the address in `$schema`.** It ignores the value.
- **Unknown keys are errors,** because a typing mistake would otherwise switch off a rule without anyone noticing.

### Invalid files

| Source | What happens |
|---|---|
| Project | The overview appears with a warning that names the first mistake. None of the file's rules apply. Reviewers cannot repair the file, so it must not block them. |
| Personal or `--rules` | The command ends with an error that names the file, the place and the mistake. |

A missing project file is normal and not mentioned. Any other failure to load it is a warning, not silence.

### Limits

A file may have 64 KB, 50 areas, 200 rules, 100 patterns per entry and 300 in total. Each pattern has at most 200 characters. Names have at most 60 characters, reasons 300. Texts are foreign input: they are shown as plain text, like titles and paths.

## Risks

- **A project could mark everything** and make the marks worthless → The overview shows the origin of each rule, so reviewers see where the marks come from.
- **An older version of the tool meets a newer format** → It warns about the unknown key and shows the overview with the other rules.
- **The rules of the default branch may be newer than an old pull request** → This is intended. The overview names the commit of the rules file.
