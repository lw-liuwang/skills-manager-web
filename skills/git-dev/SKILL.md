---
name: git-dev
description: "Find repository contribution rules and maintain a collaboration profile. Use for contribution onboarding or repository-policy questions."
metadata:
  title: Repository Contribution Rules
  created: '2026-11-10'
  updated: '2026-12-07'
---
# Repository Contribution Rules

Write a profile with sources for one repository's contribution procedure.
Use this workflow for GitHub and GitLab repositories.
Keep implementation and contribution text with their applicable workflows.

## Find the rules

Identify the repository, branch, task, and user changes.
Read applicable `AGENTS.md` files and contribution instructions.
Read the templates and policies applicable to the task.

If written rules are missing, examine a small sample of comparable contributions.
Identify each item as a written rule, observed convention, or user preference.
Do not make one contributor's preference a repository rule.
Do not use a historical profile as a replacement for repository instructions.

## Maintain one profile

Use the [profile contract](references/collaboration-profile.md).
Use an available profile with the same purpose.
Otherwise, use `.codex/COLLABORATION.md` when appropriate.
If that location is occupied or protected, select another local location.
Do not overwrite another document or change permissions to write a profile.

Record repository identity, sources, and the examination date.
Keep applicable contribution rules in the profile.
Keep individual test results in the task record.
Do not use an earlier successful test as proof for a later change.

Keep the profile out of the contribution unless the user wants it as project documentation.
Do not change project ignore rules only to hide local material.
Give subsequent work the profile location that you used.

## Select the workflow

| Result that the user wants | Skill, when available |
|---|---|
| Working code | `git-code` |
| Code quality findings | `git-code-cleanliness` |
| Issue title and first draft | `git-issue` |
| PR or MR title and first draft | `git-pr` |
| Last edit of a PR or MR draft | `polish-pr` |
| Commit message | `git-commit` |
| Plan text | `polish-plan` |
| Other technical prose | `git-plain-writing` |

Select only workflows necessary for the task.
If a companion skill is unavailable, use the repository rules and task facts directly.
Do not start agents or start implementation only because this table names a skill.

## Control delivery checks

For contribution delivery, use the [delivery checks](references/contribution-gate.md).
Do each artifact examination once.
Keep pull or merge request drafting and its last edit as two passes.
Do not add another prose pass from a repeated reference to this contract.
Obey the task's user-review rules and publication permission.
If permission or a mandatory check is missing, identify the missing item.
