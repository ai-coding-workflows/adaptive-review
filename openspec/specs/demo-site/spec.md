# demo-site Specification

## Purpose

Lets people judge the overview with real pull requests before they install the tool.

## Requirements

### Requirement: Real examples
The website SHALL show overviews of at least three public pull requests, each identical to the page that the command creates for them.

#### Scenario: Open an example
- **WHEN** a visitor opens the example for `denoland/deno#37096`
- **THEN** the page shows the same overview as the command does at the same time

### Requirement: The start page introduces the examples
The start page SHALL say what the tool does, how to run it, and for each example its title, its size and what is worth looking at. It SHALL say when the examples were created.

#### Scenario: Numbers match
- **WHEN** the start page states the number of changed lines and files of an example
- **THEN** the example shows the same numbers

### Requirement: The website is passive
The website SHALL contain no scripts and SHALL send no requests to other servers.

#### Scenario: Visit the start page
- **WHEN** a visitor opens the start page
- **THEN** the browser only requests files of the website itself
