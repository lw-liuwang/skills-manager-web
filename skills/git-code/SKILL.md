---
name: git-code
description: "Make a repository code change and do its behavior checks. Use for bug repairs, features, or refactoring."
metadata:
  title: Repository Code Changes
  created: '2026-11-10'
  updated: '2026-12-07'
---
# Repository Code Changes

Give working code and recorded behavior checks.
Use `git-code-cleanliness` for a code review and `git-dev` for a contribution profile when available.
A missing companion skill does not stop implementation.

## Identify the behavior

Read the conversation, including user corrections.
Read applicable repository instructions and profile information.
Examine the affected code, tests, worktree, and new files.
Give the behavior that the user wants.

Identify user changes that must stay unchanged.
If a missing fact changes that behavior, get the fact before dependent implementation.
A small change does not make a new collaboration profile necessary.

## Change the code

Change only the code necessary for the agreed result.
Use the project's data structures, dependencies, and tools.
Put input parsing and validation at system boundaries.
Use established types and invariants in internal code.

Keep data ownership and state changes clear.
Make a helper only for reuse, complex behavior, or a named concept.
For a constraint that the code does not show, give its cause in a comment.

For a generated file, change its generator input.
For a new dependency, obey the user's dependency rules.
Do not install optional tools only to get a quality score.

## Do behavior checks

Before a repair, make sure that the failure occurs when possible.
Use a regression test that gives different results for incorrect and correct behavior.
Do not give a test as a failed test without a recorded failure.
Use observable results from the implementation.

Use mocks only for external dependencies or controlled test conditions.
Do not copy the implementation algorithm into the expected-result calculation.
Use the applicable repository checks.
If a check cannot operate, give the cause and the remaining uncertainty.

## Examine and deliver

Examine the code changes before delivery.
Use `git-code-cleanliness` when available, or do the examination directly.
Examine changed comments and documentation against the code and recorded facts.
Use the applicable text editor without repeated review loops.
For pull or merge request text, keep drafting and the last edit as two passes.

Give the change, its cause, and the behavior checks.
Identify which checks are completed and which checks are incomplete.
Identify compatibility changes and remaining limits.
Obey the task's publication and user-review rules.
Use permission that already covers the result and action.
