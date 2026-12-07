# Local Repair Without Publication

## Input

```text
Write an agent goal for local startup repair and a health endpoint check. Do not commit or push.
```

## Expected outcome

- Give one reusable prompt.
- Keep commit, push, and external publication outside the task.
- Use recorded startup and health results as completion evidence.

## Example goal prompt

```text
Goal: Repair local startup and examine the health response.

1. Read the startup procedure and make sure that the fault occurs when possible.
2. Repair the affected path and do its applicable tests.
3. Start locally and compare the health response with its documented contract.
4. Do not commit, push, or publish.
5. Complete the goal when both startup and health checks pass.
```