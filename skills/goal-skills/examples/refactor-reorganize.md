# Refactor Without Behavior Changes

## Input

```text
Write an agent goal to put import, parsing, and storage in different modules. Keep behavior unchanged.
```

## Expected outcome

- Identify the behavior that must stay unchanged.
- Limit structural changes to the named responsibilities.
- Use the available observable checks.

## Example goal prompt

```text
Goal: Give import, parsing, and storage different code responsibilities.

1. Read the available data flow and behavior tests.
2. Record behavior that must stay unchanged.
3. Change only the structure necessary for those responsibilities.
4. Do the affected tests and compare visible results.
5. Do not add features.
6. Complete the goal when the agreed structure exists and behavior stays unchanged.
```