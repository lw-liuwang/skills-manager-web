---
name: polish-plan
description: "Make plan text clear with actions, causes, and checks. Use in Plan mode or when the user wants a plan, explanation, or plan revision."
---
# Plan Text Editing

Make the plan clear for the user to examine.
These principles come from the user's `shuorenhua` skill.
For an agent goal prompt, use `goal-skills` when available.
For PR text, use `polish-pr` when available.
This skill changes plan text, not execution permission.

## Collect the facts

In Plan mode, use these rules before the first plan explanation or question.
Use them again when a plan changes.
A progress report does not make a full plan format necessary.
Identify the result, constraints, facts, and important unknown conditions.

If an unknown condition changes the proposed action, examine that condition or get the missing decision.
Do not hide a decision that is not yet made with vague text.
Do not turn a possible cause into a confirmed diagnosis.

Use Chinese by default in this workspace.
Obey the user's language and length instructions.
Keep identifiers, commands, quantities, and external requirements accurate.

## Write the plan and questions

Start with the problem and result that the user wants.
Put dependent actions in order.
Connect each important action to its cause or expected result.
If a technical term changes the plan decision, give that term's function.
Put a condition before its dependent action.

For each important result, give an observable check.
For example, identify the page response after a failed login.
Do not use "complete verification" as a substitute for a test scenario.
Keep a small plan short.

For a complex plan, give the overall procedure before necessary technical information.
Compare options only when they change results, cost, or compatibility.
Do not add templates, roadmaps, or approval steps without a task condition.

For a question, identify the action that depends on the answer.
Give the result and compromise for each option.
Recommend an option only with supporting facts.
Make routine implementation decisions from the available facts.

## Make the last edit

Write the draft.
Then examine it from the user's position in a different pass.
Make sure the user can identify the result, actions, causes, and checks.

Compare the edited text with the facts and conditions.
Keep negation, responsibility, uncertainty, and technical information.
Remove repetition and praise that has no additional information.
Give the edited plan without an intermediate approval round.
