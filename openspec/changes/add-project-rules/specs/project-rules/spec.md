# Spec Delta

## Purpose

Lets a project and its reviewers describe areas and critical paths that the built-in rules cannot know.

## ADDED Requirements

### Requirement: Project rules come from the default branch
The system SHALL read the file `.github/adaptive-review.json` from the default branch of the repository that receives the pull request. It SHALL NOT read this file from the pull request, from its target branch if that is another one, or from a fork.

#### Scenario: Pull request changes the rules
- **WHEN** a pull request removes a rule from the file
- **THEN** the rule still applies to this pull request, and the file is a required spot of the review control rule

#### Scenario: Other target branch
- **WHEN** a pull request targets the branch `feature` while the default branch is `main`
- **THEN** the rules come from `main`

#### Scenario: Project without rules
- **WHEN** the default branch has no such file
- **THEN** the overview is the same as without this feature

### Requirement: Personal rules
The command SHALL also apply the rules file in the user's configuration directory, if there is one. The action SHALL NOT read it.

#### Scenario: Project that does not use the tool
- **WHEN** a user with a personal rule for `**/pricing/**` opens a pull request of a project without a rules file
- **THEN** a changed file `src/pricing/tax.ts` is a required spot labeled as a personal rule

### Requirement: Try out a local file
The option `--rules <file>` SHALL use this file in place of the project's rules file. It SHALL work together with all output options, and the overview SHALL say that a local file was used.

#### Scenario: Test before merging
- **WHEN** a user runs the command with `--rules .github/adaptive-review.json` and a changed local copy
- **THEN** the overview shows the effect of the local copy and not of the file in the default branch

#### Scenario: Missing file
- **WHEN** the named file does not exist
- **THEN** the command ends with status 2, names the file and creates no overview

### Requirement: Rules only add
Rules from files SHALL add required spots and SHALL NOT remove any. Each required spot SHALL name every rule that matched, with its origin and reason.

#### Scenario: Several sources match
- **WHEN** a built-in rule and a project rule match the same file
- **THEN** the file is one required spot that lists both, and only one of them as built in

#### Scenario: Image in a marked directory
- **WHEN** a pull request changes an image whose path a project rule names
- **THEN** the image is a required spot, although it has no changed lines

### Requirement: Areas
If areas are defined, the overview SHALL show for each area with changes its changed lines, files and required spots. Each file SHALL count for the first matching area only, and files without an area SHALL be shown together, so that all numbers add up to the totals.

#### Scenario: Overlapping areas
- **WHEN** a file matches the areas "Frontend" and "Tooling", in this order
- **THEN** it only counts for "Frontend"

#### Scenario: Files without an area
- **WHEN** 3 of 10 changed files match no area
- **THEN** the overview shows these 3 files as "Everything else"

### Requirement: Published schema
A JSON Schema SHALL describe the format and be available at a fixed public address. A rules file MAY name a schema in `$schema`. The tool SHALL accept this key and SHALL NOT send a request to its address.

#### Scenario: Editor support
- **WHEN** a rules file names the published schema and is opened in an editor that supports JSON Schema
- **THEN** the editor completes the keys and marks a rule without a reason

#### Scenario: Same result
- **WHEN** an example file within the size limits is valid or invalid according to the schema
- **THEN** the tool comes to the same result

### Requirement: Mistakes are visible
An invalid project file SHALL lead to a warning in the overview that names the mistake, and none of its rules SHALL apply. An invalid personal or local file SHALL end the command with a message that names the file, the place and the mistake.

#### Scenario: Typing mistake in the project file
- **WHEN** the project file contains the key `readLinebyLine`
- **THEN** the overview shows the built-in required spots and a warning that names this key

#### Scenario: Typing mistake in a local file
- **WHEN** the same file is used with `--rules`
- **THEN** the command ends with status 2 and names the key

### Requirement: Rules files are foreign input
Texts from rules files SHALL be shown as plain text. No pattern SHALL be able to make the tool noticeably slow, and files above the documented limits SHALL be treated as invalid.

#### Scenario: Hostile reason
- **WHEN** a reason contains `<script>` or `</pre>`
- **THEN** page and summary show these characters as text
