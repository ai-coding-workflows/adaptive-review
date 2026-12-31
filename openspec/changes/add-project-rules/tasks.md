# Tasks

## 1. Format

- [x] 1.1 Write the schema and the check of rules files; verify with a shared set of valid and invalid examples that both agree, including unknown keys, limits and `$schema`
- [x] 1.2 Use the existing pattern matching for rules files; verify with tests, also with patterns made to be slow

## 2. Sources

- [x] 2.1 Load the project's file from the default branch; verify with tests for a changed file in the pull request, another target branch, a fork, a missing file and a failed request
- [x] 2.2 Read the personal file, but not in the action; verify the location on Linux, macOS and Windows with tests
- [x] 2.3 Add `--rules <file>`; verify with tests that it replaces only the project's file and that mistakes end with status 2

## 3. Overview

- [x] 3.1 Add the rules to the required spots with their origin, and the rules file to the review control rule; verify with tests that no built-in spot is lost
- [x] 3.2 Add areas to page, text and JSON; verify that the numbers add up to the totals for the recorded examples
- [x] 3.3 Show the origin, the commit of the project's file and warnings; verify in a real browser, in light and dark mode, at 375 pixels, and with hostile texts

## 4. Documentation and publication

- [x] 4.1 Describe the built-in rules, the rules file, `--rules` and the marks in `.gitattributes` in `README.md`, and the new fields in `docs/json-format.md`
- [ ] 4.2 Publish the schema with the website; verify in an editor that it completes and checks a file
- [ ] 4.3 Add a rules file to this project; verify after the merge that its action uses it
- [ ] 4.4 Have the project owner try it with a real project
