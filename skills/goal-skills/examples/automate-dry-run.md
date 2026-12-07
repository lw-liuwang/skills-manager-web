# Repeatable CSV Automation

## Input

```text
Write an agent goal for a local script to remove CSV duplicates, use consistent column names, and write a summary. Include dry run first.
```

## Expected outcome

- Identify input and output contracts.
- Keep dry run free of source data changes.
- Include repeat operation and failure behavior.

## Example goal prompt

```text
Goal: Make a repeatable local CSV processing script.

1. Identify inputs, output fields, and duplicate rules.
2. Add a dry run that shows proposed results without source file changes.
3. Examine sample data, duplicate rows, and invalid inputs.
4. Use a second operation on the same data to examine repeat behavior.
5. Do not overwrite source files without permission.
6. Complete the goal when the sample outputs and failure behavior meet the agreed contract.
```