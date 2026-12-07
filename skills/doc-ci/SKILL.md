---
name: doc-ci
description: "Examine English technical documents against ASD-STE100. Use for document CI with script checks followed by contextual analysis."
---
# Doc CI

Complete one document check in this order: script checks, contextual analysis, then a combined result.
The scripts are internal tools for this skill.
Use the same agent for the analysis unless the user gives delegation instructions.

This skill gives findings and suggested repairs.
Change source documents only when the task includes editing permission.
Use the applicable editing workflow for a new draft.

## 1. Do the script checks

Make sure a local dictionary is available before the first scan.
The public repository contains the builder, not the restricted dictionary text.
If setup is necessary, read [the dictionary setup](references/check-contract.md#local-dictionary-setup).

Identify the Markdown or UTF-8 text files in the task.
Select `procedural` for instructions or `descriptive` for information.
For mixed documents, select `descriptive` as the initial profile.
Read [the check contract](references/check-contract.md) for mode changes and word-count exceptions.

Use the script from this skill's directory:

```bash
python3 scripts/doc_ci.py scan /path/to/document.md --mode descriptive --output /path/to/task/scan.json
```

Use an available project glossary with `--glossary` when applicable.
For glossary structure, read [the glossary guide](references/glossary.md).
Keep reports in the task's permitted working directory.
Do not put reports over source files.

The script uses its local dictionary without network access or additional runtime packages.
A scan gives fixed-rule results, sentence counts, and vocabulary candidates.
An automatic pass does not complete this skill.
If the script fails with code 1, continue into analysis with its report.
If setup fails with code 2, correct the input or report the blocker.

## 2. Do contextual analysis

Read each source document, including the context around every finding.
Read [the analysis guide](references/context-review.md).
Examine word meanings, parts of speech, technical terms, grammar, instructions, conditions, and clarity.
Do not accept a word only because an approved dictionary entry exists.
Do not reject a technical term only because the dictionary does not contain it.

Use the lookup command for the necessary dictionary records:

```bash
python3 scripts/doc_ci.py lookup check --format json
```

Use the script's sentence counts for instruction limits in a mixed document.
For an instruction, the limit is 20 words.
For descriptive information and notes, the limit is 25 words.
If a name or title changes the count, correct the glossary and repeat the scan.
Do not dismiss a fixed-rule error through an unsupported semantic judgment.

Resolve every vocabulary candidate from its actual uses.
Give the applicable rule, source location, quotation, and suggested repair for each violation.
Mark an important unknown as blocked.
Do not give a document as passed while necessary analysis is missing.

## 3. Give one combined result

Write the analysis in the [review format](references/review-format.md).
Bind it to the scan ID and document hashes from the script report.
Then use the merger to make the result reproducible:

```bash
python3 scripts/doc_ci.py complete /path/to/task/scan.json --review /path/to/task/agent-review.json --output /path/to/task/doc-ci.json
```

The merger keeps script errors and verifies review coverage.
It rejects stale documents, changed check inputs, and incomplete review records.
A missing or blocked analysis cannot give a passing result.
The merger does not start a different agent or prove the accuracy of an agent's judgment.

Give one conclusion: passed, failed, or incomplete.
Include the important findings and the report location.
Identify the checked scope and remaining limits.
Use the user's language for the result.
Keep source quotations and identifiers unchanged.
Do not give the result as a formal STE certification.
