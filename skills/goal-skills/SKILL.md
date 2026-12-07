---
name: goal-skills
description: "Write a reusable goal prompt with task limits and completion tests. Use when the user wants an executable AI agent goal."
---
# Agent Goal Prompts

Write one reusable prompt that gives another AI agent a result and instructions to reach it.

## Selection and handoff

Use this skill when the user wants an agent goal or autonomous execution prompt.
A direct `$goal-skills` instruction also selects it.
For a plan without an agent goal, use `polish-plan` when available.
For code, review, or PR text, use that task's workflow directly.
Do not add goal generation as a prerequisite for those tasks.

Prompt generation alone does not start the task in the prompt.
If the user also wants execution of an agreed goal, use the available permission.
Do not add another confirmation for the same goal and action.

## Identify the result

Read the conversation, including corrections, before project sources.
Identify the result, permitted changes, exclusions, and completion tests.
Examine only the project files necessary for the result analysis.
Identify facts and assumptions with different labels.

Get a missing decision only when it changes the result or action limits.
For an idea, do not treat code or a repository as available without supporting facts.
If facts are missing, make their collection the first task in the prompt.
Do not do a full project audit only to write the prompt.

## Write the prompt

For competing directions, use the [decision guide](references/goal-judgment-matrix.md).
Use the [prompt checklist](references/goal-template.md) when applicable.
Keep a bounded repair bounded.
For a long-term goal, include all agreed phases and their completion tests.
Do not add unrelated product work to extend execution.

Use the user's language unless the user gives a different language instruction.
Keep any opening text that the user supplies.
Start the reusable block with the result.
Include applicable sources, action limits, execution steps, checks, completion, and stop conditions.

For a goal with multiple phases, include an action and verification loop through all phases.
A report or one repair does not complete a larger agreed goal.
Stop when the whole goal has the results that its completion conditions specify.

Include GitHub, deployment, email, or database writes only under applicable permission.
Tools and credentials alone do not give that permission.
If publication already has permission and access, include it without another approval step.
Keep a result local when external delivery is not part of the task.

## Examine and deliver

Make sure that the prompt is usable without this conversation.
Make sure that actions stay within user instructions.
Use completion conditions that the receiving agent can examine.
Keep unknown facts and environment limits clear.

Give one reusable block with a short introduction.
Give alternatives only for a choice that is not yet made or when the user wants comparison.
Do not replace the prompt with an audit or execution report.
Read the [worked cases](references/example-walkthrough.md) only when necessary.