# Worked Goal Cases

Read only a case that helps with the present ambiguity.
The examples in [the example index](../examples/README.md) give additional input and outcome pairs.

## A bounded repair

The user wants a goal prompt for local startup repair and a health endpoint check.
The user does not give permission for commit or push.

Keep the result local.
Include initial inspection, the smallest applicable repair, startup, and the health response.
Stop when those completion conditions have the specified results.
Do not add deployment or a project-wide roadmap.

## A goal with multiple phases

The agreed goal includes startup, session history, and runtime error handling.
The startup repair passes its checks.

Record that result and continue with session history.
Do not stop at the phase boundary or hand the remaining work back as a suggestion.
After all agreed phases pass their checks, complete the goal.
Do not search for unrelated features to extend it.

## Available permission for publication

The user gives permission to commit and push the agreed documentation to a known repository.

Include remote and branch examination, contribution checks, commit, push, and remote verification.
Do not add another approval question for the same publication.
Do not extend this permission to a package registry, production deployment, or public message.

## Missing production facts

The user wants local repair and production deployment but gives no target environment.

Include the local repair and deployment preparation.
Identify the target environment and necessary access before deployment.
If database changes become necessary, identify their data effects and recovery procedure.
Get the environment facts before deployment.
Do not give deployment as successful without recorded verification.
Keep other permitted local work in progress while the missing facts are not yet resolved.

## A read-only task

The user wants only an analysis prompt and prohibits file changes.

Make findings with sources the result.
Include source inspection and uncertainty.
Do not add repairs, even if the analysis finds an obvious bug.

## A plan request

The user wants an explanation of the steps for a UI change.
The user does not want an agent goal prompt.

Use the plan workflow.
Do not make goal generation an extra prerequisite.
