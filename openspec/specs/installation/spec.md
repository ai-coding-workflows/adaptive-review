# installation Specification

## Purpose

Lets people run the tool without preparing a copy of its source.

## Requirements

### Requirement: Run from the repository
The tool SHALL run directly from its Git repository with `npx`, without a separate build step.

#### Scenario: First run
- **WHEN** a user with Node.js 24 or newer runs `npx --allow-git=root github:ai-coding-workflows/adaptive-review --version`
- **THEN** the command prints the version
