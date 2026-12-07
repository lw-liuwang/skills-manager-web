---
name: git-plain-writing
description: "Edit technical prose and keep its facts and task limits. Use for documentation, comments, issue text, or general prose reviews."
metadata:
  title: Technical Prose Editing
  created: '2026-11-10'
  updated: '2026-12-07'
---
# Technical Prose Editing

Make technical text clear without information loss.
These principles come from the user's `shuorenhua` skill.
For plans, use `polish-plan` when available.
For the last edit of a pull or merge request draft, use `polish-pr` when available.
Use `git-pr` or `git-commit` for a new contribution draft.
If a companion is unavailable, apply the necessary text rules directly.

## Identify the editing contract

Read all supplied text, user instructions, and applicable repository rules.
For comments, read the associated code.
Identify facts, judgments, uncertainty, responsibility, and quotations before the edit.
For a findings-only task, give findings without a replacement document.
Keep the author's language unless the user gives a different language instruction.
Keep structure for a local edit unless a structure change is part of the task.

## Keep the information

Keep actors, actions, objects, conditions, and negation.
Keep quantities, units, comparisons, compatibility, and task limits.
Identify which results are possible and which results have verification.
Identify which checks are planned and which checks are completed.

Keep attribution, responsibility, and AI disclosure.
Keep API identifiers, commands, errors, and quotations unchanged.
Do not change program behavior through a prose edit.

If text and code disagree, identify the conflict before a correction to the facts.
Do not make a stronger conclusion only to make text shorter.
Do not turn missing tests into a claim that behavior stays unchanged.
If an edit can cause information loss, keep the original text.

## Edit and examine

Use names of objects and verbs that show the action.
Put the primary result or question before supporting information.
Remove repetition and praise that contains no additional information.
Keep the author's judgment and uncertainty.

Do not use synonym changes or word lists as a substitute for context.
For a comment, give constraints that the code does not show.
Keep machine directives and code unchanged unless the task includes those changes.

Compare the edit with the original text and its sources.
After a change to an executable example, do its applicable check.
Give the edited text or the findings that the user wants.
Identify any necessary change to the technical content.
Do not give AI-authorship or quality scores without a defined method.
