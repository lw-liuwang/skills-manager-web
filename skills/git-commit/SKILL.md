---
name: git-commit
description: "Write Git commit messages from selected changes and repository rules. Use for development, squash, or merge message text."
metadata:
  title: Git Commit Messages
  created: '2026-11-10'
  updated: '2026-12-07'
---
# Git Commit Messages

Write a subject and body for the changes that the user selects.
Use `git-code` for code changes and `git-pr` for pull or merge request text when those skills are available.

## Identify the input

Read the user's instructions for message type and change selection.
Read applicable repository rules and the collaboration profile, if available.
Examine the index, worktree, and new files.
Identify changes from other tasks.

If change selection is not clear, get the user's selection before the message.
If the only input is a supplied diff, use that diff.
Do not give a repository inspection as completed in that case.

## Write the message

Use the project's format, capitalization, and subject length.
If no format rule is available, use a short imperative subject.
Give the action and its object.
When the body helps the reader, give the cause, behavior change, and important compatibility limits.
Keep incomplete checks and uncertainty.
Use English unless the user or project gives a different language instruction.

For a squash message, give the combined result.
For a merge message, identify the merge and its purpose.
Keep patch-email markers out of the permanent Git subject.
Do not add Conventional Commits without a project rule.
Do not copy a file list or full test log into the body.

## Attribution and delivery

Use issue references only for the correct relation.
Identify automatic trailers as tool output, not author text.
Give signatures, reviews, or test results only from recorded facts.
Obey DCO and AI disclosure rules.
If a necessary identity is missing, identify that item.

Give the subject and body in a reusable form.
Identify the change set that they cover.
Keep presentation labels out of the subject.
For a message-only task, do not change the index or make a commit.
For a wider task, use its publication permission and user-review rules.
This skill does not give additional publication permission.
