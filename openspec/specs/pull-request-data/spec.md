# pull-request-data Specification

## Purpose

Defines which pull requests can be opened, what is read from GitHub, and how the data stays complete, consistent and harmless for the reviewer's computer.

## Requirements

### Requirement: Open a pull request by reference or URL
The command SHALL accept a github.com pull request as `github:owner/repository#number` or as its web address. It SHALL reject any other input before contacting GitHub.

#### Scenario: Short reference
- **WHEN** the user passes `github:denoland/deno#37096`
- **THEN** the command creates the overview for that pull request

#### Scenario: Address copied from the browser
- **WHEN** the user passes `https://github.com/denoland/deno/pull/37096/files`
- **THEN** the command creates the same overview as for the short reference

#### Scenario: Unsupported input
- **WHEN** the user passes a reference without a number, or an address on another host
- **THEN** the command fails, shows both accepted forms, and sends no request

### Requirement: Work without setup in the reviewed repository
The command SHALL work for every pull request the signed-in user can read, whether open, closed or merged. The reviewed repository SHALL NOT need any configuration.

#### Scenario: Someone else's public repository
- **WHEN** the user opens a pull request in a public repository they do not belong to
- **THEN** the overview is created without changing anything in that repository

### Requirement: Use the existing GitHub sign-in
The command SHALL use the user's existing sign-in of the GitHub command-line tool. It SHALL NOT ask for, store or display access tokens.

#### Scenario: GitHub tool missing
- **WHEN** the GitHub command-line tool is not installed
- **THEN** the command fails and says what to install

#### Scenario: Not signed in
- **WHEN** the GitHub command-line tool is installed but not signed in
- **THEN** the command fails and names the command for signing in

### Requirement: Only read, and only from GitHub
The command SHALL only send reading requests, and only to GitHub. It SHALL NOT send usage data anywhere.

#### Scenario: Creating an overview
- **WHEN** an overview is created
- **THEN** the pull request and its repository are unchanged, and no service other than GitHub was contacted

### Requirement: Never run code from the pull request
The command SHALL treat all content of the pull request as data. It SHALL NOT check out the repository, or run or load any file from it.

#### Scenario: Pull request changes build scripts
- **WHEN** a pull request adds install scripts, hooks or configuration for this tool
- **THEN** none of them has any effect on the command or on the reviewer's computer

### Requirement: Totals match GitHub
The added lines, deleted lines and number of files in a complete overview SHALL equal the totals GitHub reports for the pull request.

#### Scenario: Complete data
- **WHEN** the overview for `denoland/deno#37096` is created
- **THEN** it reports 724 added lines, 10,704 deleted lines and 102 files, as GitHub does

### Requirement: Missing data is visible
If GitHub delivers fewer files or lines than its own totals state, the overview SHALL be marked as incomplete and SHALL name the number of missing files and lines.

#### Scenario: More files than GitHub lists
- **WHEN** a pull request has 3,400 changed files and GitHub lists only 3,000 of them
- **THEN** the overview is created for 3,000 files and states that 400 files, and how many lines, are missing

### Requirement: One overview describes one state
All data about the changes SHALL belong to the same head commit, and the overview SHALL show that commit. Data about the unchanged project and previous sizes SHALL come from the pull request's base commit.

#### Scenario: Push while loading
- **WHEN** a new commit is pushed while the data is being loaded
- **THEN** the command loads the data again, and fails with an explanation if the state changes once more

### Requirement: Clear failure
If no overview can be created, the command SHALL explain the cause and the next step, end with an error status, and leave no partial overview.

#### Scenario: Pull request not found
- **WHEN** the pull request does not exist or the user has no access to it
- **THEN** the message names both possible causes, because GitHub does not distinguish them

#### Scenario: GitHub not available
- **WHEN** the network fails or the request limit is reached
- **THEN** the message names that cause and the command ends with an error status
