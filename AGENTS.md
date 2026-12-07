# Development

- Use Node.js 22.12 or newer. Keep the backend on the standard library; the frontend uses React and OpenUI components, built with Vite. Discuss unrelated dependencies first.
- Keep skill storage separate from agent directories. Never overwrite an existing agent skill.
- Run `npm run check` and `npm test` after changing application behavior.
- Verify UI changes in a browser; use OpenUI components and theme tokens for controls and surfaces.
- Use isolated home and data directories for tests. Never deploy test skills into the user's agents.
- Keep temporary files outside the repository and honor `TMPDIR`.
- Keep reusable skills in `skills/`. Keep project handoff notes and the restricted full ASD dictionary local.
- Bundle imported skill definitions, scripts, required references, and licenses in `skills/`. Local import and use must not download skill files from upstream. Keep source URLs for attribution.
- Run `npm run test:skills` after changing `skills/doc-ci/`; these tests use an authored fixture dictionary.
