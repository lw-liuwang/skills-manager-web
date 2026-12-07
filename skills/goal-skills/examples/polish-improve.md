# Public Usage Documentation

## Input

```text
Write an agent goal to make the README useful for installation and use. The core behavior works. Keep code unchanged.
```

## Expected outcome

- Keep this a documentation task.
- Use recorded installation and use procedures.
- Do not give installation as successful without an installation check.

## Example goal prompt

```text
Goal: Make the README usable by a new user.

1. Read the supported installation and use procedures.
2. Write the necessary steps, examples, and known limits.
3. Examine commands against the recorded implementation.
4. Use isolated local checks when applicable.
5. Keep code unchanged.
6. Complete the goal when a new reader can identify installation, basic use, and important limits.
```