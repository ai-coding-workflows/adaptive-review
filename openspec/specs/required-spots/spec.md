# required-spots Specification

## Purpose

Marks the files that reviewers must read line by line because a mistake there is especially costly, and gives the reason for each one.

## Requirements

### Requirement: Built-in rules for critical paths
The system SHALL mark a changed file as a required spot if its path matches one of eight built-in rules: CI and release workflows, review control, agent instructions, Git hooks, access control, security and cryptography, data migrations, or payments.

#### Scenario: Matches in the example
- **WHEN** the overview for `denoland/deno#37096` is created
- **THEN** the required spots are `.github/workflows/ci.ts`, `.github/workflows/ci.generated.yml` and `cli/tools/publish/auth.rs`

#### Scenario: Review control
- **WHEN** a pull request changes `CODEOWNERS` or `.gitattributes`
- **THEN** that file is a required spot

### Requirement: Files that act on the reviewer's machine
The rule for agent instructions SHALL match instruction files such as `CLAUDE.md` and `AGENTS.md`, and everything in the directories of coding agents, such as `.claude`, `.agents`, `.omp` and `.pi`, including skills. The rule for Git hooks SHALL match hook directories, the configuration of hook managers, and files named like a Git hook. Both SHALL match at any depth and regardless of case.

#### Scenario: Skill of an agent
- **WHEN** a pull request changes `.agents/skills/release/SKILL.md`
- **THEN** the file is a required spot of the rule for agent instructions, although it is documentation by type

#### Scenario: Git hook
- **WHEN** a pull request adds `.husky/pre-commit`
- **THEN** the file is a required spot of the rule for Git hooks

### Requirement: Rules match whole words
Rules that look for words in a path SHALL match whole words only, regardless of case. Separators and capital letters inside a name SHALL count as word boundaries.

#### Scenario: Word inside a compound name
- **WHEN** a pull request changes `src/ClientSecretsTable.vue`
- **THEN** the file is a required spot of the access control rule

#### Scenario: Similar word
- **WHEN** a pull request changes `src/authors/list.ts`
- **THEN** the access control rule does not match

### Requirement: Word rules apply to source and deleted source
The rules for access control, security and cryptography, data migrations and payments SHALL only match source files, including deleted ones. The rules for workflows, review control, agent instructions and Git hooks SHALL match every file.

#### Scenario: Test of a critical area
- **WHEN** a pull request changes `src/auth/login.test.ts`
- **THEN** the file is not a required spot

#### Scenario: Generated workflow
- **WHEN** a pull request changes a workflow file that is marked as generated
- **THEN** the file is a required spot, because GitHub runs exactly this file

### Requirement: Renaming does not avoid a rule
The rules SHALL check both the old and the new path of a renamed file. A file without changed lines SHALL only be a required spot if the rename moves it into or out of the paths for workflows, review control, agent instructions or Git hooks.

#### Scenario: Critical file renamed and changed
- **WHEN** a pull request moves `src/auth/check.ts` to `src/util/check.ts` and changes 30 lines in it
- **THEN** the file is a required spot of the access control rule

#### Scenario: Review control switched off by a rename
- **WHEN** a pull request renames `.github/CODEOWNERS` to `docs/owners.txt` without changing a line
- **THEN** the file is a required spot of the review control rule

### Requirement: Each spot has a reason
Each required spot SHALL show its path, its changed lines, every rule that matched, and a sentence on why this area is critical. Each file SHALL appear only once.

#### Scenario: Several rules match
- **WHEN** a pull request changes `src/auth/encryption.ts`
- **THEN** the overview lists one required spot that names both matching rules

### Requirement: Each spot leads to its diff
Each required spot SHALL link to the diff of its file in the pull request on GitHub.

#### Scenario: Open a spot
- **WHEN** the user follows the link of a required spot
- **THEN** GitHub opens the changed files of the pull request at that file

### Requirement: No match is not an all-clear
If no rule matches, the overview SHALL say that no rule matched. It SHALL NOT call the pull request safe or suggest that reading is unnecessary.

#### Scenario: Pull request without required spots
- **WHEN** the overview for `excalidraw/excalidraw#12849` is created
- **THEN** it states that none of the built-in rules matched and that this does not mean there is nothing to check

### Requirement: The pull request cannot change the rules
Nothing the pull request contains SHALL switch off or change a rule. The tool SHALL NOT read any rule settings from the repository.

#### Scenario: Pull request contains a configuration
- **WHEN** a pull request adds a configuration file that claims to disable rules
- **THEN** the required spots are the same as without that file
