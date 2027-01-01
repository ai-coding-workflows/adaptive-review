# npm-package Specification

## Purpose

Lets people run the tool with a short command and a fixed version.

## Requirements

### Requirement: Run from npm
The published package SHALL run with `npx adaptive-review` without further options, build steps or dependencies.

#### Scenario: Installed package
- **WHEN** a user with Node.js 24 or newer installs the package
- **THEN** the command `adaptive-review` works, and nothing else was installed

### Requirement: Only what is needed
The package SHALL contain only the built code, the README, the license and `package.json`. The release workflow SHALL NOT store artifacts.

#### Scenario: Content of the package
- **WHEN** the package is created
- **THEN** it contains no sources, tests, documents or examples

### Requirement: Publication by version tag
Pushing a tag `v<version>` SHALL publish this version after the tests pass, and only if the tag matches the version in `package.json`.

#### Scenario: Wrong tag
- **WHEN** the tag `v0.2.0` is pushed while `package.json` says 0.1.1
- **THEN** nothing is published and the run fails
