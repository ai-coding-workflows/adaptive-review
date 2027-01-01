# change-tree Specification

## Purpose

Arranges the changed files along the directories of the project, so that reviewers see where a pull request concentrates and can look deeper only where they want to.

## Requirements

### Requirement: The tree follows the project
The system SHALL arrange the changed files in the directories they belong to. Every changed file SHALL appear exactly once at its current place, and a moved file also at the place it has left. The numbers of a directory SHALL be the sums of everything below it.

#### Scenario: Tree adds up
- **WHEN** the overview for `denoland/deno#37096` is created
- **THEN** the tree contains 102 files, and the changed lines at its top level add up to 11,428

### Requirement: Docs, assets and generated files have their own branch
Files whose content counts as other in the composition SHALL form a separate branch, even if the pull request deletes them. This branch SHALL come last and start closed. If a pull request contains only such files, they SHALL form the main tree instead.

#### Scenario: Assets outweigh the code
- **WHEN** the overview for `maximum-trainer/virtualrow#1650` is created
- **THEN** `src` with 27,094 lines is the first directory, and the separate branch contains 1,114 files with 3,440,528 changed lines

#### Scenario: Documentation only
- **WHEN** a pull request changes only documentation
- **THEN** its files form the main tree

### Requirement: Few rows at first
The system SHALL decide which directories start open. The directory with the most changed lines SHALL be opened first, as long as the main tree shows at most ten rows. Directories with less than 20 % of the changed lines of the main tree SHALL start closed. The top level SHALL always be visible. A top-level directory with more than half of these lines SHALL always start open, even beyond ten rows.

#### Scenario: Start of a very large pull request
- **WHEN** the overview for `denoland/deno#37096` is created
- **THEN** `cli` starts open, and `cli/tools`, `tests` and `.github/workflows` start closed

#### Scenario: One directory contains almost everything
- **WHEN** the overview for `supabase/supabase#55461` is created, where `apps/docs` contains 6,427 of 6,435 lines
- **THEN** `apps/docs` starts open although the tree then has 13 rows, and its subdirectories start closed

### Requirement: Long lists are folded
A directory that contains only one changed directory and no changed file SHALL share a row with it. More than eight directories, or more than three files, in the same place SHALL be folded, with the largest directories staying visible.

#### Scenario: Nested directories without other changes
- **WHEN** all changes below `libs` are in `libs/cli_parser/src`
- **THEN** one row shows `libs/cli_parser/src`

#### Scenario: Many files in one directory
- **WHEN** eight files directly in `cli` have changed
- **THEN** one row stands for these eight files and opens to all of them

### Requirement: Unchanged neighbors on demand
For each open directory, the overview SHALL state how many unchanged directories and files it contains, as of the base commit. If several directories share a row, they SHALL be counted together. A directory that does not exist in the base commit SHALL NOT show this information.

#### Scenario: What is next to a new package
- **WHEN** the user opens the unchanged neighbors in `packages` for `excalidraw/excalidraw#12832`
- **THEN** the directories `fractional-indexing`, `history` and `laser-pointer` and two files appear

#### Scenario: Neighbors cannot be loaded
- **WHEN** GitHub does not deliver the complete project tree
- **THEN** the overview is created without neighbors and says that they are missing

### Requirement: Neighbors open as rows of the tree
On the page, the number of unchanged neighbors SHALL be part of the directory's row, except on narrow screens. It SHALL switch their rows on and off for this directory, and they are off at first. Each row SHALL look quieter than changed ones and link to the unchanged file or directory on GitHub. If the row stands for several directories, the neighbors further out SHALL come last under their own caption.

#### Scenario: Context of a changed module
- **WHEN** the user switches on the 20 unchanged neighbors of `inbound-auth-core` for `n8n-io/n8n#48141`
- **THEN** they appear in this directory, and the order and the other directories stay as they are

### Requirement: The order can be switched
The page SHALL offer two orders for all rows: largest first, which is chosen at first, and the order of a file tree. In the order of a file tree, changed and unchanged entries of a directory SHALL be mixed, directories first, then by name. Otherwise unchanged entries SHALL follow the changed ones. Switching the order SHALL NOT open, close, show or hide anything. A row that stands for several files or directories SHALL stay one row.

#### Scenario: Familiar order
- **WHEN** the user chooses the order of a file tree for `denoland/deno#37096` and switches on the neighbors of `cli`
- **THEN** the changed directory `args` comes first, `tools` stands between the unchanged `standalone` and `tsc`, and "8 files directly here" follows after all directories

### Requirement: Entries of the other branch are not missing
While neighbors are switched on, changed entries that only the other branch lists SHALL appear too, with a note that leads there.

#### Scenario: Changed documentation next to source files
- **WHEN** a pull request changes `a/f.ts` and `a/README.md`, and the user switches on the neighbors of `a` under source and tests
- **THEN** `README.md` appears in its place, says that its changes are listed below, and leads to them

### Requirement: Largest first
Unless the user chooses another order, directories SHALL be ordered by changed lines, largest first, and so SHALL files within a directory. Equal values SHALL be ordered by the size of files without countable lines, then by path.

#### Scenario: Order of directories
- **WHEN** the overview for `denoland/deno#37096` is created
- **THEN** `cli` is the first directory and `tests` the second

### Requirement: Same change, same tree
The same set of changed files SHALL always produce the same tree with the same directories open.

#### Scenario: Files delivered in another order
- **WHEN** GitHub delivers the same files in a different order
- **THEN** the tree is unchanged
