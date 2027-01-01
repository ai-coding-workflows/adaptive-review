# theme-switch Specification

## Purpose

Lets readers choose the brightness of a page independently of their system.

## Requirements

### Requirement: Switch between light and dark
The overview page and the start page of the website SHALL start in the setting of the system and offer a switch to the other one. The switch SHALL work with mouse and keyboard, have a name for screen readers, and need no script.

#### Scenario: Dark system
- **WHEN** the system is set to dark and the reader uses the switch once
- **THEN** the page is light, and using it again makes it dark
