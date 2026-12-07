# Development

- Use Node.js 22 or newer and its standard library. Discuss new dependencies first.
- Keep skill storage separate from agent directories. Never overwrite an existing agent skill.
- Run `npm run check` and `npm test` after changing application behavior.
- Use isolated home and data directories for tests. Never deploy test skills into the user's agents.
- Keep temporary files outside the repository and honor `TMPDIR`.
