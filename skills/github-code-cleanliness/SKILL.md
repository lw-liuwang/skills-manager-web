---
name: github-code-cleanliness
description: "Examine code changes for design and maintenance problems. Use for code-quality reviews or code examination before a commit."
license: MIT
metadata:
  title: Code Quality Review
  created: '2026-11-10'
  updated: '2026-12-07'
---
# Code Quality Review

Find design problems in the given code changes.
Use `github-code` for feature implementation or bug repair when available.
This skill adapts principles from `unclebob/ub-mode`.
Read [source notes](references/upstream.md) for attribution and optional tool targets.

## Identify the review limits

Read the user's instructions, repository rules, and change set.
Include new files, tests, scripts, and executable examples.
Read unchanged code necessary for the analysis of the affected behavior.
For a supplied fragment, give the limits of that input.

For a read-only review, give findings without file changes.
If repairs are part of the task, keep them within its limits.
Do not turn a review into general repository cleanup.

## Examine design and behavior

| Area | Examination |
|---|---|
| Change selection | Each change serves the agreed result |
| Decisions | One owner for each rule |
| Data | Structures show valid states and ownership |
| Boundaries | External inputs receive necessary validation |
| Invariants | Internal code does not repeat established boundary checks |
| Shared state | Concurrent operations do not lose data or corrupt another result |
| Structure | The primary operation is clear without unrelated information |
| Helpers | Each helper gives reuse, complex behavior, or a named concept |
| Tests | Tests give different results for correct behavior and incorrect behavior |

For each finding, give a failure scenario or maintenance problem.
Keep project style when another style has no applicable benefit.
Do not put similar code together when its decisions are different.
Do not add checks for hypothetical conditions without a trigger and benefit.

## Tools and results

Use the project's applicable format, analysis, and test commands.
Before an optional tool, examine its language support and operating conditions.
Do not give manual findings as tool results.
Give quality measurements only from recorded results.

Do not change structure only to get a better score.
For mutation tests, use an isolated copy or a supported recovery procedure.
If a mandatory check cannot operate, record that gap.

Give each finding's location, problem, and consequence.
If repairs are permitted, give the smallest applicable repair and its effects.
After a repair, repeat only affected checks.
After repeated failed repairs, examine the common assumption.
If there are no findings, give that result with the review limits.
Do not make a commit or publish from a read-only review.
