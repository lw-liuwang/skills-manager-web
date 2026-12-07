---
name: git-pr
description: "Write a pull or merge request title and first draft from code changes and test results. Use for GitHub PR or GitLab MR descriptions."
metadata:
  title: Pull and Merge Request Drafts
  created: '2026-11-10'
  updated: '2026-12-07'
---
# Pull and Merge Request Drafts

Write pull or merge request text from facts for a reader who has no conversation context.
Use the repository host's terms: pull request (PR) on GitHub and merge request (MR) on GitLab.
Use `polish-pr` for the last edit when available.
Use `git-code` for implementation and `git-commit` for commit text when available.

## Collect the facts

Read the user instructions, repository rules, request template, and AI policy.
Use applicable profile information when available.
Before changes to a published request, read its remote title and body.
Keep user edits and project-managed markers.

Examine the diff, baseline, new files, and affected behavior.
Use recorded test results.
For an implementation task, complete the necessary code and experiments before the request draft.
For a text-only task, identify missing facts without code changes.

## Write the first draft

Give the change in the title.
Give the problem trigger, user effect, and behavior after the change.
Give a cause or constraint that the diff does not show.
Give applicable test scenarios and observed results.
Keep important compatibility changes and incomplete checks.

Use the repository template when available.
Otherwise, use only the structure necessary for the change.
Use English unless the user or repository gives a different language instruction.
Keep a small repair description short.
Do not add Conventional Commits or fixed sections without a rule.

## Select verification information

Show which behavior the checks examined.
Identify which checks failed, which checks could not operate, and which checks are inapplicable.
For performance claims, keep inputs, units, hardware, comparisons, and adverse results.
Do not give one request credit for combined performance improvements without supporting data.

Keep full logs in the task record.
Include reproduction commands when necessary for the reader.
Give the command that you used.
Do not give a different command as the command that you used.
Do not use test counts alone as proof of correct behavior.

## Attribution and last edit

Use issue-closing keywords only for the correct issue relation.
Keep DCO, authorship, and AI disclosure information.
Give signatures, approvals, or maintainer support only from recorded facts.
For a human-only section, keep human text or give an outline of facts for its author.
Do not fill that section with generated prose.

Write the first draft in the task area, out of the contribution diff.
Then use `polish-pr`, if available, for a second editing pass.
Otherwise, make a second editing pass after the first draft exists.
Do not make the two passes at the same time.
Do not get approval for the intermediate draft.

Give the title and body in reusable form.
For text-only work, do not make or change a remote request.
For authorized publication, obey the task's checks and user-review rules.
