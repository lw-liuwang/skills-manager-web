# Startup Repair

## Input

```text
Convert this task to an agent goal: the app no longer starts locally. Repair only startup and examine the health endpoint.
```

## Expected outcome

- Keep the repair within the startup behavior.
- Include the observed fault and a health response check.
- Do not add deployment or unrelated repairs.

## Example goal prompt

```text
Goal: Restore local startup and a working health endpoint.

1. Examine the startup instructions and make sure that the fault occurs when possible.
2. Make the smallest applicable repair.
3. Start the service and examine the health response.
4. Complete the goal when startup and the health response pass their checks.
```