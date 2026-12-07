# Skill Library

These skills are maintained with Skills Manager Web.
Import this directory from the local repository, or select skills from this Git repository in the Web interface.
Import creates library copies. Deployment to an agent remains a separate action.

| Skill | Purpose |
|---|---|
| [rederive](rederive/SKILL.md) | Learn a codebase by working through its design decisions with guided questions |
| [doc-ci](doc-ci/SKILL.md) | Script checks, contextual STE analysis, and a combined document result |
| [skill-creator](skill-creator/SKILL.md) | Skill creation and maintenance |
| [github-dev](github-dev/SKILL.md) | Repository contribution rules and collaboration profiles |
| [github-code](github-code/SKILL.md) | Code changes and behavior checks |
| [github-code-cleanliness](github-code-cleanliness/SKILL.md) | Code quality review |
| [git-commit](git-commit/SKILL.md) | Commit message text |
| [github-pr](github-pr/SKILL.md) | PR titles and first drafts |
| [polish-pr](polish-pr/SKILL.md) | A separate final edit of a PR draft |
| [github-plain-writing](github-plain-writing/SKILL.md) | Technical prose editing |
| [polish-plan](polish-plan/SKILL.md) | Plan text and clarification questions |
| [goal-skills](goal-skills/SKILL.md) | Reusable agent goal prompts |

Skill names, descriptions, and UI metadata are stored within each skill.
Machine-specific runtime records and deployment links stay in the application's local data directory.
The directory layout contains no machine-specific source paths.

## Codebase learning

After deployment to an agent, use `$rederive <local repository path or Git URL>` to start a guided learning session.
The skill asks design questions, adds constraints, and points to source locations after you solve each problem.
Its analysis scripts use Bash, Git, and Python 3. Session maps and progress logs stay in the target repository's `.rederive/` directory.

## Doc CI setup

Call `$doc-ci` after deployment to an agent.
Its agent runs the script, reads the document and dictionary, and gives one combined result.
The Python checker itself does not start a separate AI service.

The full ASD-STE100 PDF and derived dictionary are local resources, excluded from Git.
Follow [local dictionary setup](doc-ci/references/check-contract.md#local-dictionary-setup) before the first check.
Tests use authored fixture data and run without the restricted dictionary:

```bash
npm run test:skills
```

## Sources and local records

Third-party licenses and attribution remain with their skills.
See [third-party notices](../THIRD_PARTY_NOTICES.md) for the packaged sources.
Personal project handoff notes under `github-dev/profiles/` stay local.
They are not necessary to use the contribution-profile workflow.
