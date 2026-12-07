# Contribution Delivery Checks

The task owner controls these checks for the contribution.
Complete the applicable preparation, repairs, and tests before user review.
Use available permission for the agreed actions.
Do not repeat an approval question when that permission already covers the action and result.

## Artifact limits

Identify all artifacts in the contribution, including new files outside the index.
Include code, tests, scripts, executable examples, titles, descriptions, and messages when applicable.
Keep unrelated user changes and index contents.
An empty diff does not show whether new artifacts are available.

For generated or third-party files, examine the changed output and its source.
Change the generator input when the project uses a generator.
Keep legal text and external quotations unchanged.

## Code examination

If code is part of the contribution, examine it for specified design and behavior problems.
Use `git-code-cleanliness` when available.
Otherwise, do the same examination directly from the repository rules.
A missing companion skill does not stop the task.

Keep repairs within the agreed task.
For a read-only review, give findings without file changes.
Use the project's applicable checks.
Do not give manual findings as tool results.
Give numerical scores or successful checks only from recorded results.
If a mandatory check cannot operate, record its failure cause and missing result.

## Text examination

After the code and facts are stable, examine the contribution text.
Use the most applicable editor:

- `polish-plan` for plans and their questions.
- `polish-pr` for the last edit of a PR or MR draft.
- `git-plain-writing` for other prose, comments, and docstrings.

If an editor is unavailable, examine the text directly.
For a pull or merge request, keep the first draft and the last edit as two different passes.
Do not add another pass only because two skills refer to these checks.

Make sure that the text agrees with the code and recorded test results.
Keep quantities, conditions, responsibility, uncertainty, and incomplete checks.
Keep template fields and AI disclosure.
For comments and docstrings, keep machine directives and executable examples correct.
After a change to an executable example, do its applicable check.
Do not change an API through a prose edit.

## Delivery and permission

Give the complete result or directly accessible files for user review.
Give recorded check results and missing results.
If publication is part of the task, identify its action and target.
Do not give a local draft as a published result.

By default, give the completed contribution to the user for review before commit, push, or remote changes.
If the task gives different publication permission, obey that permission.
If the user has already given permission for the agreed result and action, continue under that permission.
Do not add another approval step from this reference alone.
If permission is missing, complete local preparation before the approval question.

After a material change, repeat only the affected checks.
If the available permission does not include the change, get the missing decision before that action.
Do not start these delivery checks recursively from a companion skill.
