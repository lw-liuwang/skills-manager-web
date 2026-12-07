# Agent Review Format

Write UTF-8 JSON after the contextual analysis.
Use the exact `scan_id`, document `path`, and `sha256` from the script report.
Include every selected document once.

```json
{
  "schema_version": 1,
  "scan_id": "COPY_FROM_SCAN",
  "documents": [
    {
      "path": "COPY_FROM_SCAN",
      "sha256": "COPY_FROM_SCAN",
      "checks": {
        "scope_and_counting": {"status": "pass", "reason": "Document-specific evidence."},
        "vocabulary_and_meaning": {"status": "fail", "reason": "The opening command uses Check as a verb."},
        "grammar_and_voice": {"status": "pass", "reason": "Document-specific evidence."},
        "instructions_and_conditions": {"status": "pass", "reason": "Document-specific evidence."},
        "clarity_and_consistency": {"status": "pass", "reason": "Document-specific evidence."}
      },
      "candidate_decisions": [
        {"id": "COPY_FROM_CANDIDATE", "decision": "violation", "reason": "The approved noun meaning does not cover an imperative verb."}
      ],
      "findings": [
        {
          "rule": "STE-1.2",
          "severity": "error",
          "line": 1,
          "column": 1,
          "message": "Check is used as an imperative verb.",
          "evidence": "Check",
          "suggestion": "Use Examine if inspection is the intended action."
        }
      ]
    }
  ]
}
```

Replace every example value with the actual analysis.
Do not copy generic pass reasons into the completed review.

For a check status, use `pass`, `fail`, `not_applicable`, or `blocked`.
For a candidate decision, use `accepted`, `violation`, or `uncertain`.
Resolve every candidate once, including all its source occurrences in the reason when they differ.
A candidate decision does not replace examination of unflagged words.

Use `error` for a supported violation.
Use `warning` for a useful non-blocking observation.
For an important unknown, use a blocked group or an uncertain candidate.
A failed group or candidate violation needs an error finding.
An error finding needs a failed group.

Use a real STE rule ID, or `DOC.SCOPE` for a document-scope problem.
Locations are one-based.
The `evidence` text must start at the given line and column in the source.
Give a suggested repair without a claim that it was applied.
For no candidates or findings, use an empty array.

The merger verifies coverage and source freshness.
It does not verify that an agent actually reasoned correctly.
The skill's agent remains responsible for the analysis and its evidence.
