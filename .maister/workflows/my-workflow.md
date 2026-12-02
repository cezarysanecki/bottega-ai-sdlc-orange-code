# Small Repository Change

Plans a bounded repository change, waits for explicit approval, implements and tests the accepted plan, and delegates an independent implementation audit.

## `planning`

**Does.** Inspect the relevant code and prepare an implementation-ready plan for the supplied task. Identify the acceptance criteria, affected files, implementation steps, and the smallest relevant test strategy.

**Writes.** Keep the plan concise and actionable. Separate requirements from implementation steps and state unresolved risks explicitly.

**Summary.** State what the plan covers, its key acceptance criteria, affected areas, test strategy, decisions, and remaining risks so the approval checkpoint can be decided without reconstructing the analysis.

**Re-run.** Incorporate the approval note, replacing superseded plan content rather than appending a history of revisions.

## `implementation`

**Does.** Read the approved plan, implement it without expanding scope, and run the smallest repository-supported checks that verify the change.

**Writes.** Record the changed files, exact commands executed, their results, and every relevant check that was not executed with the reason.

**Summary.** State what was implemented, whether the acceptance criteria are satisfied, the verification outcome, and any remaining risk for the independent auditor.
