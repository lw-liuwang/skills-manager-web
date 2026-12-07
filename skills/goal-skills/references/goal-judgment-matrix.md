# Goal Decision Guide

Select the goal type from the result that the user wants.
Project condition alone does not select the task.
A broken project can still be the subject of a read-only investigation.

| User's result | Initial action | Completion evidence | Limit |
|---|---|---|---|
| Project analysis | Examine related structure and behavior | Findings with sources and agreed recommendations | No repairs for a read-only task |
| Research or specification | Compare authoritative sources and known facts | Sources, open questions, and a usable specification | No unrequested implementation |
| New local artifact | Identify the first usable result | Artifact and a real use example | No assumed cloud service |
| Added capability | Examine the affected interface | New behavior and compatibility checks | No unrelated refactor |
| Repair | Make sure that the fault occurs when possible | Correct behavior and a regression check | Keep unrelated behavior |
| Refactor | Identify behavior that must stay unchanged | Same observable behavior with the agreed structure | No hidden feature changes |
| Prose improvement | Identify reader, facts, and document purpose | Clear text with the same technical facts | No code changes unless included |
| Automation | Identify inputs, outputs, and repeat operations | Repeatable result, dry run, and failure handling | Keep source data until overwrite permission is clear |
| Experiment | Identify comparison inputs and measurements | Comparable data and stated uncertainty | No results without measurements or a fixed winner |
| Publication | Identify destination, version, and available permission | Correct content at the agreed visible location | No extra destinations or audiences |
| Product idea | Identify user, use case, and first usable artifact | A bounded artifact and a realistic use example | No invented product roadmap |

Use these types to select the prompt contents.
They do not give permission for the listed actions.

## When a choice is necessary

If different interpretations change the result, get the missing decision.
Use alternatives only when the user wants comparison or an important choice is not yet resolved.
Do not give a menu before every goal prompt.
If the user has selected the direction, write that direction directly.

## Whole-goal continuation

For a bounded task, stop when its completion conditions have the specified results.
For an agreed goal with multiple phases, continue into the next phase after its predecessor passes its checks.
Do not stop after analysis when the goal also includes implementation.
A completed phase does not give permission for unrelated work.

## Execution handoff

Goal generation gives the user a reusable prompt.
It does not itself change code or publish artifacts.
If the user also wants execution, use the agreed goal and available permission.
If the referenced goal is missing, get that goal before dependent actions.
If the user gives a clear execution instruction, do not add another permission step for that same action.
