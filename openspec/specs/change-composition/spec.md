# change-composition Specification

## Purpose

Shows what a pull request is made of, so that reviewers see at once how much of it is source code they may need to read.

## Requirements

### Requirement: Every file belongs to exactly one part
The system SHALL assign every changed file, with all its changed lines, to exactly one of four parts: source, tests, deleted files, or other. Changed lines are added plus deleted lines.

#### Scenario: Parts add up
- **WHEN** the overview for `denoland/deno#37096` is created
- **THEN** it shows 535 lines of source, 320 of tests, 10,520 in deleted files and 53 of other, which add up to 11,428

### Requirement: Fully deleted files are separate
A file that the pull request deletes completely SHALL count as a deleted file, whatever it contained.

#### Scenario: Deleted source file
- **WHEN** a pull request deletes `cli/tools/publish/auth.rs`
- **THEN** its lines count as deleted files and not as source

#### Scenario: Lines deleted from a remaining file
- **WHEN** a pull request deletes 50 lines from a source file that remains
- **THEN** these 50 lines count as source

### Requirement: Tests are recognized by path
A remaining file SHALL count as tests if its path follows a common test convention of its language, unless it is generated, a lockfile, an asset or binary.

#### Scenario: Test file next to the source
- **WHEN** a pull request changes `src/login.test.ts`, `pkg/login_test.go` or `tests/test_login.py`
- **THEN** each of these files counts as tests

### Requirement: Other contains what is rarely read line by line
Lockfiles, generated files, documentation, translations, assets and binary files SHALL count as other. Assets are drawings and models stored as text, such as CAD files, 3D models and SVG images, recognized by file extension. The overview SHALL state for each such file which of these kinds it is.

#### Scenario: Lockfile
- **WHEN** a pull request changes 4,000 lines in `package-lock.json`
- **THEN** these lines count as other, and the file is labeled as a lockfile

#### Scenario: CAD files with millions of lines
- **WHEN** the overview for `maximum-trainer/virtualrow#1650` is created, which changes 33 `.step` files with 3,434,332 lines
- **THEN** these lines count as other, the files are labeled as assets, and 28,080 lines of source remain

### Requirement: Everything else is source
A remaining file that matches no other part SHALL count as source. This includes configuration and files of unknown type.

#### Scenario: Unknown file type
- **WHEN** a pull request changes a file with an extension the system does not know
- **THEN** the file counts as source, so that it is not overlooked

### Requirement: The pull request cannot relabel its own files
The system SHALL respect which files the repository marks as generated in its root `.gitattributes` file. It SHALL read these marks from the base commit, never from the pull request.

#### Scenario: Repository marks generated files
- **WHEN** the base commit marks `api/client/**` as `linguist-generated`
- **THEN** changed files below `api/client` count as other and are labeled as generated

#### Scenario: Pull request adds a mark
- **WHEN** a pull request marks `src/**` as generated and changes `src/login.ts`
- **THEN** `src/login.ts` still counts as source

### Requirement: New files are told apart from changed ones
The system SHALL assign every file one state: new, changed, moved or deleted. This state is independent of the part. For the whole pull request and for each directory, the system SHALL count the files per state. For the whole pull request, it SHALL also state the share of changed lines in new files.

#### Scenario: Code added as a new package
- **WHEN** the overview for `excalidraw/excalidraw#12832` is created
- **THEN** it shows 33 new and 29 changed files, and 96 % of the lines in new files

#### Scenario: Moved file with edits
- **WHEN** a pull request renames a file and changes 10 of its lines
- **THEN** the file counts as moved, with 10 changed lines

### Requirement: File sizes where lines cannot be counted
For changed files whose lines GitHub does not count, such as images and other binary files, the system SHALL determine the size before and after the change. The overview SHALL state the number of these files, their total size, and how much larger or smaller they are than before. The size of a deleted file is its size before the change. A file that is only renamed SHALL NOT count here.

#### Scenario: Models replaced and added
- **WHEN** the overview for `maximum-trainer/virtualrow#1650` is created
- **THEN** it states 1,070 files without countable lines with 37 MB, which is 15 MB more than before

#### Scenario: Moved file with replaced content
- **WHEN** a pull request moves an image and replaces its content
- **THEN** the file counts as moved, and the overview states its new size and that its content changed

#### Scenario: Sizes not available
- **WHEN** GitHub does not deliver the complete project tree
- **THEN** the overview is created and says that sizes are missing

### Requirement: Files without changed lines stay visible
Renamed, binary and other files without changed lines SHALL be listed and included in the number of files.

#### Scenario: Pure rename
- **WHEN** a pull request only renames 14 files
- **THEN** the overview shows 14 files with 0 changed lines, each with its old and new path
