---
name: polish-pr
description: "Make the last edit of a pull or merge request draft after code and checks. Use for GitHub PR or GitLab MR descriptions ready for editing."
---
# Pull and Merge Request Last Edit

Make a pull or merge request draft useful to a reviewer who has no conversation context.
Use PR for GitHub and MR for GitLab in the edited text.
Do this editing pass after the first draft exists.
Use `git-pr` for initial drafting when available.
Use `polish-plan` for plans and `git-plain-writing` for other prose when available.

## Read the draft and facts

Read the title, body, template, repository rules, diff, and recorded check results.
Before changes to a remote draft, read that draft again.
Keep user edits and project-managed blocks.
If no draft exists, write the first draft before this editing pass.
For incomplete implementation or checks, give the limit before a publication claim.
Do not get approval for an intermediate draft.

## Edit for the reviewer

Put the problem and behavior change first.
Keep the trigger that causes the problem.
Give a constraint or design compromise when it helps the reader examine the change.
Use names of objects and verbs that show the action.

Remove repetition, empty praise, and reports about the development sequence.
Use the length necessary to give the change and its supporting facts.
Do not add fixed sections without a repository rule.

Keep API contracts, compatibility, commitments, uncertainty, and task limits unchanged.
Keep code blocks, commands, and quoted errors unchanged.
For a human-only section, keep the human text or give suggestions for its author.
Obey attribution and disclosure rules.

## Keep necessary verification information

Keep checked scenarios and observed results.
Keep failures and incomplete checks that limit the conclusion.
For performance or numerical claims, keep related inputs, units, and comparisons.
Keep reproduction instructions when necessary for the reader.

Put full logs and unrelated environment information in the task record.
Remove isolated test counts unless they show coverage or meet a repository rule.
Do not turn successful tests into a performance claim.
Do not make a stronger claim only to make it shorter.

## Examine the edited draft

For each paragraph, identify its problem, behavior, cause, or supporting facts.
Remove text that contains none of these items.
Make sure each new claim has supporting facts.
Make sure verification limits stay clear.
Give the title and body, or the remote URL after authorized publication.
Use the task's publication permission and user-review rules.

Read [accepted examples](references/accepted-pr-examples.md) only when an example helps.
Read [historical research](references/pr-writing-research.md) only for an applicable project question.
Do not use another project's facts or historical policy for this request.
