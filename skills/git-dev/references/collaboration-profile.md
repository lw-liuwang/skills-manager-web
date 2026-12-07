# Collaboration Profile

Use one local profile to record the contribution rules for one repository.
Use a profile with the repository instructions.
It does not replace them.

## Identity and sources

Record the remote URL, repository root, Git common directory, branch, revision, and date.
These fields identify repositories and worktrees that have the same name.
For each important rule, give its source file, section, configuration, or public record.

Keep these source types different:

- A written repository rule.
- A convention from the contributions that you examined.
- A user instruction.
- An unknown condition that you must examine.

For an observed convention, record which contributions you examined.
Do not make one author's preference a rule for all contributors.
Keep the status of a trial procedure.
Record maintainer approval, commands, or equipment only from sources.

## Profile contents

Include only applicable information.
The table is a checklist, not a mandatory document format.

| Area | Information to record |
|---|---|
| Identity | Repository, revision, module, date, and profile location |
| Contribution path | Issue, discussion, PR, MR, email patch, or maintainer pull message |
| Issue | Type, template, title format, reproduction, and environment information |
| PR or MR | Template, title format, compatibility, design discussion, tests, and performance data |
| Commit | Development, squash, and merge formats, issue references, and trailers |
| Code | Names, data ownership, interfaces, format, errors, and generated files |
| Tests | Available commands, dependencies, hardware, CI, and known test limits |
| Authorship | CLA, DCO, signatures, AI disclosure, and sections for human authors only |
| Delivery | User review and publication rules for this task |
| Unknowns | Missing facts and the sources necessary to find them |

Use the repository host's terms: pull request (PR) on GitHub and merge request (MR) on GitLab.
Read the applicable local templates, including `.github/` or `.gitlab/` when present.

Read commands before use.
A command in a document does not give permission to use it.
Record general test procedures here.
Keep test results for an individual change in that task's record.

## Profile use and maintenance

Give subsequent work the recorded profile path and applicable sections.
Supply task facts with it: user instructions, original text, diff, baseline, discussions, and test results.
Do not make another profile because the first profile uses a different location.

Before use, examine the applicable repository source files for changes.
After a module, baseline, template, or policy change, change the affected profile sections.
Do not collect all project history again.

Keep the profile outside the contribution unless the user wants it as project documentation.
Keep available user changes and index contents.
Do not change ignore rules only to hide a local profile.

## Historical source pointers

These pointers came from research on 2026-11-09.
Read the applicable source before use.

- SGLang: `.github/pull_request_template.md` controls PR types, scopes, and optional hardware labels.
- PyTorch: read the PR template, `CONTRIBUTING.md`, and `AI_POLICY.md` for authorship and disclosure rules.
- JAX: read `docs/contributing.md` for contribution size and AI communication rules.
- Linux: read `Documentation/process/submitting-patches.rst` for email patches.
- Linux: read `Documentation/admin-guide/reporting-issues.rst` for issue reports.
- Linux: read `Documentation/maintainer/pull-requests.rst` for maintainer pull messages.

A pull or merge request title rule is not automatically a development commit rule.
A repository mirror is not automatically the project's contribution path.
