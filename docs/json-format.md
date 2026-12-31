# JSON format

`adaptive-review <pull request> --json` prints one JSON document. The page and the text version show nothing that is missing here.

`formatVersion` is currently 1. It changes when a program that reads the format has to change too. New fields can appear without a new version.

Characters that control the terminal or change the reading direction are escaped as `\uXXXX`. After parsing, all texts are exactly as on GitHub. Treat them as foreign input.

## Top level

| Field | Content |
|---|---|
| `formatVersion` | Version of this format |
| `pullRequest` | `reference`, `url`, `title`, `author` (GitHub name, or `null` if the account is gone), `description` (as written by the author), `descriptionHtml` (formatted, reduced to harmless elements, or `null`), `baseCommit`, `headCommit` |
| `missing` | `files`, `additions` and `deletions` that GitHub did not deliver, or `null` if the data is complete |
| `projectTreeComplete` | `false` if GitHub did not deliver the complete project. Sizes and unchanged neighbors are then missing |
| `projectFiles` | Number of files in the project before the change, or `null` if unknown |
| `totals` | [Sums](#sums) of the whole pull request, plus `additions`, `deletions`, `sizeBefore` and `sizeAfter` |
| `parts` | `source`, `tests`, `deleted` and `other`, each with `files` and `lines`. Every file belongs to exactly one part |
| `requiredSpots` | Paths of the files to read line by line, largest first |
| `ruleSources` | The rules files that were used: `origin` (`project`, `personal` or `local`), `file`, `commit` and `url` (only for the project's file, otherwise `null`), and `problem`, which says why none of its rules apply, or is `null` |
| `areas` | `null` if no areas are defined. Otherwise each area with changes, largest first: `name`, [`sums`](#sums) and `files` (paths). The last one has the `name` `null` if files belong to no area. Every file belongs to exactly one |
| `moves` | Moved files, grouped by `from` and `to`. `files` contains the new paths |
| `tree` | `main` and `other`, each a [directory](#directory). `other` contains docs, assets and generated files, or is `null` if there are none or if they form the main tree |
| `files` | Every changed [file](#file), sorted by path |

Lines are always added plus deleted lines. Sizes are in bytes.

## File

| Field | Content |
|---|---|
| `path`, `previousPath` | The previous path is `null` unless the file was moved or copied |
| `state` | `new`, `changed`, `moved` or `deleted` |
| `additions`, `deletions` | Changed lines |
| `content` | `source`, `tests` or `other`, regardless of the state |
| `kind` | For `other`: `lockfile`, `generated`, `asset`, `binary`, `documentation` or `translation`. Otherwise `null` |
| `size` | `before` and `after`, only for files whose content changed but whose lines cannot be counted. Otherwise `null` |
| `rules` | `name`, `reason` and `origin` (`built-in`, `project`, `personal` or `local`) of every matching rule. A file with rules is a required spot |
| `url` | The diff of this file on GitHub |

## Directory

| Field | Content |
|---|---|
| `path` | The path. It is empty for the project root |
| `sums` | [Sums](#sums) of everything below |
| `open` | Whether the page shows the directory open at first |
| `directories` | Changed directories inside, largest first. A directory that only lost files has 0 files. A directory whose only change is one subdirectory is left out, and the path of the subdirectory contains both |
| `files` | Paths of the changed files directly inside, largest first |
| `filesOpen` | Whether the page lists these files right away. Only matters for more than three files |
| `movedAway` | New paths of the files that were directly here before and are now in another directory |
| `unchanged` | Unchanged entries next to the changes, as of the base commit: `path`, `directories` (`name` and number of `files`), `files` (names) and `elsewhere` (`name` and `directory`), which are changed entries that only the other tree lists |

## Sums

| Field | Content |
|---|---|
| `files`, `lines` | Number of files and changed lines |
| `states` | `files` and `lines` for `new`, `changed`, `moved` and `deleted` |
| `requiredSpots` | Number of required spots |
| `uncounted` | `files` without countable lines and their total `size`: as it is now, or as it was for deleted files |
| `onlyTests` | Whether all files are tests |
| `movedAway` | Number of files that were here before and are now elsewhere. They are not part of `files` |
