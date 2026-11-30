---
name: my-workflow
description: Use when the user wants a small plan-to-implementation workflow with a saved plan, an explicit approval gate, implementation, validation, and an independent audit.
disable-model-invocation: true
---

Run this workflow for the task in `$ARGUMENTS`.

1. Analyze the relevant code and create an implementation plan with acceptance criteria.
2. Save the plan to `.my-tasks/YYYY-MM-DD-<task-slug>.md`.
3. Call `ask_user` with choices to implement, revise the plan, or stop.
4. Do not edit code before the user selects implement.
5. Implement the accepted plan and run the smallest relevant tests.
6. Invoke the `implementation-auditor` agent with the task, plan path, changed files, and test results.
7. Report the implementation result and every blocking audit finding.

If the audit verdict is `INCOMPLETE`, do not describe the task as complete.
