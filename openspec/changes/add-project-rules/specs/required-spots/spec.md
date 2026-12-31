# Spec Delta

## MODIFIED Requirements

### Requirement: The pull request cannot change the rules
Nothing the pull request contains SHALL switch off or change a rule. The tool SHALL only read rule settings from the default branch of the repository, and these SHALL only add rules. The built-in rule for review control SHALL also match the rules file of this tool.

#### Scenario: Pull request contains a configuration
- **WHEN** a pull request adds a rules file that claims to disable rules
- **THEN** the other required spots are the same as without that file, and the rules file itself is a required spot
