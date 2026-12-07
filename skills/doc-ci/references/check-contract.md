# Script Check Contract

`doc_ci.py` uses only the Python standard library.
The full dictionary is local data and is excluded from the public repository.
The scripts do not edit source documents or start an AI service.

## Commands and results

| Command | Result |
|---|---|
| `scan` | Fixed-rule findings, sentence counts, vocabulary candidates, and source hashes |
| `lookup` | Dictionary entries, word forms, meanings or alternatives, examples, and PDF page numbers |
| `complete` | A combined result from the scan and the agent review |

| Exit code | Interpretation |
|---|---|
| 0 | The selected stage passed |
| 1 | The document has an error |
| 2 | Input, configuration, or review data is invalid or stale |
| 3 | The combined check lacks a complete contextual review |

For `scan`, code 0 applies only to fixed checks.
The report still says `semantic_review: pending`.
For `complete`, code 0 means both stages passed their recorded checks.
Warnings remain visible in the report.

## Fixed checks

- Rule 5.1: at most 20 words in a procedural sentence.
- Rule 6.3: at most 25 words in a descriptive sentence.
- Rule 6.6: at most six sentences in a descriptive paragraph.
- Rule 8.1: no semicolons in prose.
- Rule 4.2: no recognized unambiguous contractions, such as `don't` or `you're`.
- Input checks: source text and configuration must be usable.
- Review checks: the analysis must cover every file and vocabulary candidate.

The checker preserves line and column locations.
Markdown lists, paragraphs, and table cells form different prose blocks.
Headings, YAML frontmatter, code blocks, link destinations, HTML comments, and literal quotations have different treatment.
Blockquotes remain prose, since a blockquote can contain a new note or instruction.

For word counts, inline code and quoted text count as one item.
Balanced parentheses count as one item.
Hyphenated words, numbers, identifiers, and dotted abbreviations count as one item.
Common number-unit combinations count as one item.
Proper names and titles count as one item when the glossary identifies them.
Technical nouns do not automatically count as one word.

A note uses the descriptive limit.
A warning or caution uses the procedural limit.
These labels must have a colon.
For an explicit section mode, put this directive on its own line:

```markdown
<!-- ste:mode procedural -->
```

The mode continues until another directive changes it.
Do not add directives to a document during a check-only task.
For a mixed document without directives, use descriptive mode first.
The agent then uses `sentence_metrics` to apply procedural limits to actual instructions.
If that changes the result, include a finding under Rule 5.1.

## Vocabulary candidates

A dictionary match is not a meaning or grammar verdict.
The script reports unlisted words and words with an unapproved dictionary use.
A candidate can still be a correct technical noun, technical verb, inflection, or literal name.
Use `lookup` and source context before a decision.
The agent must examine approved words for incorrect meanings too.

The JSON dictionary comes from the official Issue 9 PDF table columns.
Each lexical record keeps its source pages and original column text.
The extracted row totals differ from the summary totals printed in the standard.
These totals are recorded in the asset instead of silently dropping records to match a target number.
The extraction does not certify dictionary completeness or word use.

## Input limits

This version supports common Markdown and plain text.
It is not a complete CommonMark or MDX parser.
Complex HTML, math, ambiguous abbreviations, and unusual formatting need contextual examination.
Use an explicit supported text conversion for a Word or PDF document.
Do not treat failed or incomplete conversion as a passed check.

## Local dictionary setup

The normal checker needs no PDF parser.
Before the first scan, create `assets/dictionary.json` from a local official Issue 9 PDF.
Use an available `pypdf` installation for this one-time build:

```bash
python3 scripts/build_dictionary.py /path/to/ASD-STE100_ISSUE9.pdf --output assets/dictionary.json
```

Do not install that optional build dependency without applicable permission.
The source is [ASD-STE100 Issue 9](https://zenodo.org/records/23666006).
Keep the official PDF and derived dictionary local unless their publication has the necessary rights.

If the dictionary already exists elsewhere, use `--dictionary /path/to/dictionary.json` for `scan` and `lookup`.
The source path is recorded in the scan report for the later review check.
Do not substitute the small test fixture for the official local dictionary.

The repository tests use authored fixture data and do not need the official PDF or full dictionary.
Run them from the repository root with `npm run test:skills`.
