# Goal Prompt Checklist

Use this checklist to write a prompt that another agent can use without the original conversation.
Keep only fields that help the task.
Keep the user's language and any opening text that the user supplies.

## Result and limits

Give the result that the user wants.
Identify the files, behavior, or artifacts that can change.
Identify important exclusions.
For an idea without code, identify the first usable artifact.
Do not add a repository, technology stack, or publication target without a task condition.

## Initial facts

Give the applicable user decisions before older project material.
Identify the necessary source files, sample inputs, or observed failures.
Identify each assumption as an assumption.
If facts are missing, make their collection the first task.
Do not give a command or test as successful without a recorded result.

## Actions and checks

Put dependent actions in order.
After each important change, include a check of its observable behavior.
Use available project commands when known.
If a command is unknown, tell the receiving agent to find the applicable project procedure.
Do not add a command without a source only to fill the template.

For a goal with multiple phases, include this loop:

1. Examine the remaining work against the agreed result.
2. Select the next necessary action within the task limits.
3. Complete that action.
4. Do the applicable check.
5. Record the result and remaining work.
6. Continue until the whole goal is complete or a stop condition applies.

A completed phase, report, or small repair does not complete a larger agreed goal.
If the goal includes implementation, continue from analysis into the agreed implementation.
If the goal is read-only analysis, do not add implementation.

## Permission and stop conditions

Record the operations that the user has authorized.
Keep excluded operations outside the prompt.
Tool access and credentials alone do not give permission.
If commit, push, deployment, or publication is already authorized, include it as a task step.
Do not add another approval question for that same action.

Stop dependent work when an unknown decision or missing access prevents a correct next action.
Keep other permitted work in progress when possible.
If permission does not include an action, prepare the result before the permission question when possible.
After repeated failures, examine the failed assumption instead of repeating the same action.
Do not add a fixed retry count on every task.

## Completion

Use observable completion conditions.
Give the expected artifact, behavior, test result, or published location.
For example: "The service starts locally, and its `/health` response has HTTP status 200."
Do not use elapsed time, effort, or an invented maturity score as completion.
Stop after all agreed completion conditions have the specified results.
Do not continue into unrelated roadmap work.

## Reusable block

```text
Goal: [specified result]

Use these facts: [applicable user decisions and project sources].
Keep these limits: [permitted changes and exclusions].
Complete these actions: [necessary actions in dependency order].
After each important change, do these checks: [observable scenarios and expected results].

Continue through all agreed phases until these results are available: [whole-goal completion].
Stop dependent work for these conditions without a resolution: [missing decision, permission, access, or failed assumption].
Give these artifacts: [usable output and recorded verification results].
```

Replace every placeholder before delivery.
Keep the block shorter for a small task.
Add information only when it changes the receiving agent's decisions.
