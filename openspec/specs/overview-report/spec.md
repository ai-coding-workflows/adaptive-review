# overview-report Specification

## Purpose

Presents the overview so that reviewers grasp size, focus and required spots within seconds, as a page in the browser, as text in the terminal, or as JSON for other programs.

## Requirements

### Requirement: The page opens by default
Without further options, the command SHALL create the overview as a page, open it in the default browser and print its location.

#### Scenario: No browser available
- **WHEN** the page cannot be opened, for example on a remote computer
- **THEN** the command prints the location of the page and still succeeds

#### Scenario: Chosen location
- **WHEN** the user names an output file
- **THEN** the page is written there and is not opened

### Requirement: The essentials come first
The page SHALL start with the title and reference of the pull request, its size, its composition, the tree and the required spots, in this order and without any interaction.

#### Scenario: First look
- **WHEN** the page for `denoland/deno#37096` opens
- **THEN** its title, 11,428 changed lines in 102 files, the four parts, the first level of the tree and three required spots are visible without opening anything

### Requirement: The author's description can be checked again
The page SHALL offer the complete description of the pull request, closed at first and labeled as the author's text, with the author's GitHub name if it is known. The row that opens it SHALL stand out from the facts around it. It SHALL open and close with a short animation where the browser supports this, except for users who prefer reduced motion. If there is no description, the page SHALL say so. The JSON SHALL also contain the original description.

#### Scenario: Recheck the purpose
- **WHEN** the page for `n8n-io/n8n#48141` opens
- **THEN** the description is not visible, but one click below the title shows it with its headings

#### Scenario: Reduced motion
- **WHEN** the operating system is set to reduced motion
- **THEN** the description opens and closes at once

#### Scenario: No description
- **WHEN** a pull request has an empty description
- **THEN** the page says that the author wrote none

### Requirement: The description keeps its form but cannot act
The page SHALL keep the formatting GitHub displays, such as headings, lists, tables, code and links. Text and lists SHALL have a comfortable line length, while tables and code can use the full width. Images SHALL be replaced by their description, and hidden comments SHALL be left out. If GitHub does not deliver the formatted text, the page SHALL show it as plain text.

#### Scenario: Description contains active content
- **WHEN** a description contains scripts, images, styles or links with a script address
- **THEN** nothing runs, nothing is loaded, and only links to web addresses can be clicked

### Requirement: Categories look different from directories
The page SHALL show source and tests under one heading, and docs, assets and generated files under another. Both headings SHALL look alike and different from directories, and SHALL state their files and changed lines. The second heading SHALL also state how many files are docs, assets and generated.

#### Scenario: Two categories
- **WHEN** the page for `denoland/deno#37096` opens
- **THEN** a heading for source and tests stands above the tree, and an equal heading with two generated files stands below it

### Requirement: Bars show size and state
Each row of the tree with changed lines SHALL show them as a number and as a bar. A bar SHALL show separately how many lines are in new, changed, moved and deleted files. A moved file SHALL be visible in the bar even without changed lines. All bars of a category SHALL use the same scale, and the heading of the category SHALL state how many lines a full bar stands for. This SHALL be at least 500 lines, so that small pull requests look small.

#### Scenario: Addition next to small edits
- **WHEN** the page for `excalidraw/excalidraw#12832` opens
- **THEN** the bar of `packages/sloppy` is by far the largest in its directory and consists only of new files, while the bar of `packages/element` consists only of changed files

#### Scenario: Small pull request
- **WHEN** a pull request changes 5 lines
- **THEN** its longest bar fills 1 % of the width

#### Scenario: Large assets
- **WHEN** a pull request changes 3 million lines in assets and 27,000 in source files
- **THEN** each category has its own scale, and the assets do not shrink the bars of the source files

### Requirement: The size can be compared between pull requests
The page SHALL show the number of changed lines on a logarithmic scale from 1 to 1 million that is the same for every pull request. If a pull request is larger, the end of the scale SHALL show this. The page and the text version SHALL state how many of the existing project files the pull request touches, unless data is missing. The four parts of the composition and the size of files without countable lines SHALL be shown as separate numbers.

#### Scenario: Two very different sizes
- **WHEN** one pull request changes 250 lines and another one 3 million
- **THEN** the marked length on the scale differs clearly, whatever the bars in the two trees look like

### Requirement: Rows show sizes next to lines
A row that contains files without countable lines SHALL show their total size in addition to the changed lines. If it contains no changed lines, it SHALL show only the size. A changed file without countable lines SHALL also show its previous size. Sizes SHALL always name the unit that fits best, from bytes to GB. The unit of lines SHALL stand above the column, or next to the number on narrow screens without headings. Lines and sizes SHALL NOT be added up or share a bar.

#### Scenario: Directory with models only
- **WHEN** `public/assets` is shown for `maximum-trainer/virtualrow#1650`
- **THEN** its row shows 37 MB instead of 0 changed lines

### Requirement: States are also written
The page and the text version SHALL state the number of new, changed, moved and deleted files for the whole pull request and for each row. States without files SHALL be left out.

#### Scenario: Directory with only new files
- **WHEN** the page for `excalidraw/excalidraw#12832` opens
- **THEN** the row `packages/sloppy` says that its 28 files are new, without being opened

### Requirement: Each state has its own column
On the page, each state that occurs in the pull request SHALL have its own column of numbers in the color of the state. The symbol SHALL stand above the column and stay visible while scrolling: `+` new, `Δ` changed, `→` moved, `−` deleted, and `↗` for files that have left. The legend SHALL explain each symbol. On narrow screens without columns, the symbol SHALL stand before each number. Pointing at a number and screen readers SHALL give its meaning in words.

#### Scenario: Compare rows
- **WHEN** the page for `n8n-io/n8n#48141` opens
- **THEN** the numbers of moved files stand below each other in one column, and nothing in a row spells out the word "moved" except the origin of a single file

#### Scenario: State that does not occur
- **WHEN** a pull request deletes no files
- **THEN** the page has no column for deleted files

### Requirement: Column headings explain themselves
Pointing at a symbol above a column SHALL name what the column counts. Pointing at the heading "lines" SHALL say that the number is the sum of added and deleted lines, that a modified line counts as one of each, and that files without lines show their size.

#### Scenario: Meaning of the line count
- **WHEN** the user points at "lines"
- **THEN** a hint says that added and deleted lines are added up

### Requirement: The bar shows the state of a single file
The row of a single file SHALL leave the columns for states empty, because its bar already shows the state. The bar SHALL also be visible for a file without countable lines, and SHALL give the state in words to screen readers and when pointing at it.

#### Scenario: Changed image
- **WHEN** a pull request changes `a.png`, for which GitHub counts no lines
- **THEN** the row shows a small mark in the color for changed files

### Requirement: Directories open in place
Each directory on the page SHALL open and close in place, down to single files. Each file SHALL show its name, state and changed lines, and link to its diff on GitHub. Rows that contain only tests SHALL say so.

#### Scenario: Open a directory
- **WHEN** the user opens `cli/tools` and then `pack`
- **THEN** its five files are listed, largest first, and the rest of the tree stays in place

### Requirement: Required spots are visible in the tree and as a list
A closed row that contains required spots SHALL show how many. An open row SHALL leave this to the rows inside it, so that no spot is counted twice on the screen. The number SHALL open and close the names, reasons and diff links of exactly the spots in this row. A list below the tree SHALL name every required spot with its full path and reason, and link to its diff on GitHub. Each entry SHALL lead back to the file in the tree, also if its directory is closed.

#### Scenario: Closed directory with a required spot
- **WHEN** `cli/tools` is closed
- **THEN** its row shows one required spot, and the list below names `cli/tools/publish/auth.rs`

#### Scenario: Open directories above it
- **WHEN** the page for `n8n-io/n8n#48141` opens with three required spots
- **THEN** only the closed rows `saml` with two and `sso-saml` with one show a number

### Requirement: Places of a required spot are connected visually
Pointing at a required spot in the tree, in the names opened from a row, or in the list below the tree SHALL highlight the same spot in the other places, or the closed directory it is in, for up to 200 spots.

#### Scenario: Spot in a closed directory
- **WHEN** the user points at an entry of the list whose directory is closed
- **THEN** the row of that closed directory is highlighted

### Requirement: Moved files can be followed
A file that moved to another directory SHALL have a row at its new place and one at the place it has left. Each SHALL name the other place and lead to it, also if its directory is closed. The place a file has left SHALL NOT count as a changed file. A file renamed within its directory SHALL have one row that states its previous name.

#### Scenario: Files moved to another module
- **WHEN** the page for `n8n-io/n8n#48141` opens
- **THEN** `inbound-auth-core` says that 16 files moved there, and `sso-saml` says that 16 files moved away

#### Scenario: Move within a directory
- **WHEN** a file moves from one subdirectory of `src/modules` to another
- **THEN** the row `src/modules` does not say that a file moved away

### Requirement: Both places of a move are connected visually
The two rows of a moved file SHALL look different from each other and from new, changed and deleted files. Pointing at one of them SHALL highlight the other, or the closed directory it is in, for up to 200 moved files.

#### Scenario: Other place is in a closed directory
- **WHEN** the user points at a moved file whose previous directory is closed
- **THEN** the row of that closed directory is highlighted

### Requirement: Usable for everyone
The page SHALL work with the keyboard alone, in light and dark mode, and on narrow screens. No information SHALL depend on color alone, except that a single file is told apart as new or changed by color and by words when pointing at it.

#### Scenario: Keyboard only
- **WHEN** the user operates the page without a mouse
- **THEN** every directory, neighbor list and link can be reached and opened, and the focus is visible

#### Scenario: Without color
- **WHEN** the page is viewed in grayscale
- **THEN** states of directories, moved and deleted files, and required spots can still be told apart by text or shape

### Requirement: Text version for the terminal
On request, the command SHALL print the overview as plain text with the same totals, parts and required spots, and with the rows of the tree that are visible at first. It SHALL fit into 80 columns, except for long paths and links.

#### Scenario: Text output
- **WHEN** the user requests text
- **THEN** the overview appears in the terminal and no page is created or opened

### Requirement: JSON version for other programs
On request, the command SHALL print the complete overview as JSON, including every file and a version number of the format. Messages SHALL NOT be mixed into this output.

#### Scenario: JSON output
- **WHEN** the user requests JSON and passes the output to another program
- **THEN** that program receives a single valid JSON document

### Requirement: Foreign text cannot act or deceive
Text from the pull request SHALL be displayed only as text. Control characters and characters that change the reading direction SHALL be made visible in the page and the text version, and escaped in the JSON.

#### Scenario: Title contains markup
- **WHEN** the title of a pull request contains a script element
- **THEN** the page shows it as text and nothing runs

#### Scenario: File name imitates another type
- **WHEN** a file name uses a direction character to look like a harmless file type
- **THEN** the character is visible as a code in the name

### Requirement: The page is self-contained
The page SHALL work without scripts and without a network connection. Opening it SHALL NOT send any request.

#### Scenario: Open the page offline
- **WHEN** the page is opened without a network connection
- **THEN** it looks and works the same, except that links to GitHub cannot be reached

### Requirement: The page stays private
The page SHALL be readable only by the user who created it, because it can describe a private repository.

#### Scenario: Shared computer
- **WHEN** another user of the same computer tries to read the page at its default location
- **THEN** the operating system denies access

### Requirement: Incomplete data is announced
If data is missing, the page, the text version and the JSON SHALL all say so. The page and the text version SHALL do this before showing any number.

#### Scenario: Incomplete pull request
- **WHEN** 400 files are missing from the data
- **THEN** a warning with this number appears above the composition
