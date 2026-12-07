# Source and Adaptation

Source: [unclebob/ub-mode](https://github.com/unclebob/ub-mode).
The original source examination was on 2026-11-09 at revision `3da62bf3fcfd2034de41f30d920d2739e566171f`.

Fixed source links:

- [SKILL.md](https://github.com/unclebob/ub-mode/blob/3da62bf3fcfd2034de41f30d920d2739e566171f/SKILL.md)
- [README](https://github.com/unclebob/ub-mode/blob/3da62bf3fcfd2034de41f30d920d2739e566171f/README.md)
- [MIT license](https://github.com/unclebob/ub-mode/blob/3da62bf3fcfd2034de41f30d920d2739e566171f/LICENSE)

Keep the [local license](../LICENSE.md) and Robert C. Martin attribution with this adaptation.

## Principles in use

The source gives its principles under "First Make it Work", "Then Make it Right", and "Practice".
This adaptation keeps these design principles:

- Small changes that serve the task.
- One owner for each decision.
- Data structures that show valid states.
- Input parsing at system boundaries.
- Ownership of shared mutable state.
- Behavior tests and repairs to the fault that causes the failure.
- Refactoring that keeps behavior unchanged.

## Source tool targets

The source gives these tool targets:

| Tool | Source target |
|---|---|
| [crapper](https://github.com/unclebob/crapper) | Function CRAP score below 10 |
| [dryer](https://github.com/unclebob/dryer) | Examination of duplicates with similarity at least 0.8 |
| [mutator](https://github.com/unclebob/mutator) | Examination of surviving and uncovered mutations |

The source repository does not contain these tools.
Before use, read each tool's applicable instructions, version information, language support, and coverage conditions.
Use a target as a mandatory gate only when the project or user gives that instruction.
If a tool is unavailable or inapplicable, keep manual findings different from numerical results.
Do not give a manual examination as a successful tool result.
Do not change structure only to get a better score.

## Adaptation limits

Keep the examination within the contribution and its necessary context.
Do not give a failed test or test-first history without recorded results.
After repeated failed repairs, examine the common assumption and state ownership.
The source phrase "Remove the assignment" does not give permission to delete unrelated code.

This skill does not include automatic delegation, worktree cleanup, per-action logs, or automatic publication.
The local contribution procedure supplies the user-review and text-check conditions.
