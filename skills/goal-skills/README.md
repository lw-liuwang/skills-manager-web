# Goal Skills: Local Library Copy

This copy writes reusable goal prompts for AI agents.
The upstream package is [DOIT-Ben/goal-skills](https://github.com/DOIT-Ben/goal-skills).
Keep upstream authorship and license information with this copy.

## Use

```text
Use $goal-skills to write a goal prompt for local startup repair.
Include a health endpoint check.
Keep the work local. Do not commit or push.
```

The result is a prompt for another agent.
Prompt generation does not start the work in that prompt.
If the user also gives execution permission, use that available permission.

For a plan without an agent goal, use the plan workflow.
For a code change or PR description, use that task's workflow directly.
Do not add goal generation as an extra prerequisite.

## Task limits

Keep bounded repairs bounded.
For a goal with multiple agreed phases, include every phase and continue until the whole goal is complete.
A report or one small repair does not complete a larger implementation goal.
Do not extend the goal into unrelated product work.

Use the applicable user instructions before older project descriptions.
Include publication only when the user gives permission for that destination and content.
Do not add another approval question for an action that already has the necessary permission.

## Package contents

- [Skill instructions](SKILL.md)
- [Prompt checklist](references/goal-template.md)
- [Decision guide](references/goal-judgment-matrix.md)
- [Worked cases](references/example-walkthrough.md)
- [Example index](examples/README.md)
- [Evaluation cases](evals/evals.json)

The evaluation cases contain historical Chinese user inputs as test data.
They use outcome criteria rather than mandatory generated phrases.
JSON validation does not show successful agent behavior.

This is a local adaptation in the Web skill library.
An update from the original source can replace these changes.
