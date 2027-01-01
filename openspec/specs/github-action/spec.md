# github-action Specification

## Purpose

Gives every reviewer of a project the overview without running anything themselves.

## Requirements

### Requirement: Overview for each pull request
The action SHALL create the overview for the pull request that started the workflow, or for the one that the workflow names. It SHALL put the text overview into the summary of the run. Only if the workflow asks for it, it SHALL also store the complete page as an artifact for one day and link to it in the summary.

#### Scenario: Pull request event
- **WHEN** a workflow with the event `pull_request` runs the action without inputs
- **THEN** the summary shows the overview of this pull request, and nothing is stored

#### Scenario: Page on request
- **WHEN** the workflow sets `store-page` to `true`
- **THEN** the summary links to the page, and GitHub deletes it after one day

#### Scenario: No pull request
- **WHEN** the action runs for another event and no pull request is named
- **THEN** it fails with a message that says how to name one

### Requirement: Reading is enough
The action SHALL only need read access to contents and pull requests, and SHALL NOT check out or run anything from the pull request.

#### Scenario: Read-only token
- **WHEN** the workflow grants `contents: read` and `pull-requests: read` only
- **THEN** the action creates the summary, and the page on request

### Requirement: The overview only informs
The content of the overview, including required spots, SHALL NOT make the action fail. Only a failure to create or store it does.

#### Scenario: Required spots
- **WHEN** the pull request has required spots
- **THEN** the summary names them and the run succeeds

### Requirement: Foreign text stays text
Text from the pull request SHALL NOT be interpreted as Markdown or HTML in the summary.

#### Scenario: Hostile title
- **WHEN** a title contains `</pre>` followed by a link
- **THEN** the summary shows these characters and no additional link
