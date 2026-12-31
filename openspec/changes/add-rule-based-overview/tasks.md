# Tasks

## 1. Project setup

- [x] 1.1 Set up the package (private, Node.js 24 or newer, no runtime dependencies) with TypeScript, build and test scripts; verify that `npm run build` and `npm test` succeed with one sample test
- [x] 1.2 Add test data for `denoland/deno#37096` and `excalidraw/excalidraw#12849` with only the fields the tool reads; verify that a test finds 102 and 70 files in it

## 2. Data from GitHub

- [x] 2.1 Read references and addresses; verify with tests for both forms, `/files` addresses, other hosts, missing numbers and characters that do not belong in a name
- [x] 2.2 Load the pull request, its file list, `.gitattributes` and the project trees of the base and head commits through `gh`; verify with a fake `gh` that several result pages, hints in the error output and a missing `.gitattributes` are handled, and that only reading requests are sent
- [x] 2.3 Report a missing `gh`, missing sign-in, unknown pull request, network failure and request limit; verify with one test per case that message and exit status are right
- [x] 2.4 Compare the totals and the head commit, load again once after a push, and record missing files and lines; verify with tests for 3,000 of 3,400 files, one push and two pushes

## 3. Overview from rules

- [x] 3.1 Match `.gitattributes` patterns; verify with tests for names starting with a dot, `**`, brackets, the last matching line, "not generated" marks and a pattern made to be slow
- [x] 3.2 Assign each file to a part and a kind; verify with a table of example paths from at least eight languages, and with the numbers for both example pull requests: 535 / 320 / 10,520 / 53 and 3,113 / 1,721 / 0 / 251 (source / tests / deleted / other). Include the asset extensions in the table. Also assign each file's state; verify with one file per GitHub state
- [x] 3.3 Build the tree and decide what starts open; verify the first view of the Deno example, a pull request whose assets outweigh the code, one with documentation only, the same result for shuffled files, renames only, a single directory, and that all sums match
- [x] 3.4 Add unchanged neighbors from the base commit; verify `packages` in `excalidraw/excalidraw#12832`, a new directory, and an incomplete project tree
- [x] 3.5 Find required spots; verify every scenario in `specs/required-spots/spec.md` that concerns matching, including renames and similar words
- [x] 3.6 Add sizes for files without countable lines; verify a new, changed, deleted, renamed, and a moved and replaced binary file, and an incomplete project tree
- [x] 3.7 Combine everything into the overview; verify with a test that parts, tree and totals agree for both examples

## 4. Text and JSON

- [x] 4.1 Make control and direction characters visible; verify with tests for a title and a file name that contain them
- [x] 4.2 Print the overview as JSON with a format version and describe the format in `docs/json-format.md`; verify that the output of both examples is a single valid document that contains every file
- [x] 4.3 Print the overview as text; verify the expected output for both examples and a width of 80 columns
- [x] 4.4 Add the command with `--text`, `--json`, `--help` and `--version`, and describe installation and use in `README.md`; verify that the documented commands work with a real pull request

## 5. Page

- [x] 5.1 Check the result of milestone 0 and adjust the layout in `design.md` if needed; verify that the chosen layout is recorded there. If milestone 0 has not taken place, ask the project owner whether to continue with the tree
- [x] 5.2 Create the page with title, closed description, size, composition, categories, tree, bars by state, neighbors, required spots, moved files and the warning about missing data; verify with tests for both examples, a pull request without required spots and an incomplete one
- [x] 5.3 Block foreign code; verify in a real browser that a hostile title and file name run nothing and that opening the page sends no request
- [x] 5.4 Write the page to a private location, open it, and support `--out`; verify the access rights with a test, and that a missing browser does not cause a failure
- [ ] 5.5 Check usability in a real browser: links into closed directories in Chromium, Firefox and Safari, keyboard only, light and dark, grayscale and 375 pixels wide; verify that everything stays readable and reachable, and that text contrast is at least 4.5 to 1
- [x] 5.6 Replace the rules-only picture in `docs/concept.md` with one from the real page; verify that the numbers in the text and the picture match the tool

## 6. Acceptance

- [x] 6.1 Add a script that selects 100 public pull requests from at least 20 repositories and 10 languages, and compares the overview with GitHub's totals; verify that all 100 match, and record the list and the result in `docs/`
- [x] 6.2 Have the project owner try the real page with `docs/ten-second-test/README.md`, using pull requests the owner has not seen, some with required spots and one without; verify that the owner understands size, focus and marks without help and that nothing misleads, and record the result there. First run on December 30, 2026: focus and marks were clear, but the changes in section 7 were needed. The owner confirmed the result on December 31, 2026

## 7. Changes after the first run of the test

- [x] 7.1 Show moved files at both places, connected by links and by pointing; verify that each of the 16 moves in `n8n-io/n8n#48141` leads to its other place and back, and that none is counted twice
- [x] 7.2 Count required spots only at the deepest visible row, and let the number open and close its own spots; verify in a real browser with `n8n-io/n8n#48141`
- [x] 7.3 Show unchanged neighbors as rows of the tree with links; verify that a link leads to the base commit
- [x] 7.4 Show the size on a fixed scale, a scale for each category, and numbers instead of a paragraph at the top; verify with a pull request of 5 lines and with `maximum-trainer/virtualrow#1650`
- [x] 7.5 Show the formatted description; verify with tests that scripts, images, attributes and script addresses do not get through, and in a real browser that nothing runs or is requested
- [x] 7.6 Connect the places of a required spot by pointing, name the author of the description, make it stand out, open it with a short animation and use the full width for it, and mark sizes above 1 million; verify with tests and in a real browser
- [x] 7.7 Always open a top-level directory with more than half of the changed lines; verify with `supabase/supabase#55461`, a test and the 94 sample pull requests
- [x] 7.8 Switch the order between largest first and a file tree, separately from showing unchanged neighbors, also for docs, assets and generated files; verify the order and indentation of every directory in four pull requests in Chromium, Firefox and WebKitGTK
- [x] 7.9 Replace the words for file states with a column per state; verify with tests, that the columns line up in Chromium, Firefox and WebKitGTK, and that text contrast is at least 4.5 to 1
- [x] 7.10 Add rules for agent instructions and Git hooks; verify with tests and count the matches in the 94 sample pull requests
- [x] 7.11 Move the symbols above the columns, keep them visible while scrolling, and leave the columns of single files empty; verify with tests, in three browsers and at 375 pixels, also for a file without countable lines
