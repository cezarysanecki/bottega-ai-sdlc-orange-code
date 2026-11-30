# External Findings: Safe Migration Patterns for a Legacy Calculation Engine

Source category: **external** (literature / web). Researched 2026-06-18.
Constraint: **behavior preservation required** (no silent change to computed charges).

---

## Pattern 1 — Strangler Fig (incremental replacement)
Coined by **Martin Fowler**. Definition: *"Like the fig, it begins with small additions,
often new features, that are built on top of, yet separate to the legacy code base. As we
do this we move bits of behavior from the legacy system into the new code base."*
Fowler's four activities: clarify desired outcomes; identify decomposable parts (find the
**seams**); replace incrementally (small isolated components = lower risk); enable
organizational change. Key advice: **avoid "big bang" replacements** (they fail on
complexity/timeline) and accept temporary "transitional architecture" that bridges old
and new.
**Sources**: <https://martinfowler.com/bliki/StranglerFigApplication.html>,
<https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>,
<https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html>
— **Confidence: High**

**Application here**: replace one pipeline stage at a time
(base → adjust → discount → surcharge → tax → round), routing each stage through the new
typed implementation behind a facade while the rest stays legacy.

---

## Pattern 2 — Parallel-run / Shadow comparison
Run old and new implementations side by side. In **shadow mode**, the modern path
receives the same inputs but its outputs are **compared offline** while the **legacy
result is what's actually returned** to clients — so discrepancies are caught with zero
customer impact. Parallel runs "prove the new stack without risking customers."
This technique is explicitly used for **billing system migration quality assurance**.
**Sources**: <https://engineering.zalando.com/posts/2021/11/parallel-run.html>,
<https://www.a1qa.com/blog/parallel-testing-to-ensure-billing-system-migration-quality/>,
<https://www.infoq.com/articles/shadow-table-strategy-data-migration/>
— **Confidence: High**

**Application here**: a `BillingCalculator` facade calls both legacy and new engines,
returns the legacy value, and logs/asserts any delta. Promote the new engine once deltas
are zero over real traffic.

---

## Pattern 3 — Characterization / Golden-Master tests (lock current behavior)
A **characterization test** (a.k.a. **Golden Master**) "describes (characterizes) the
actual behavior of an existing piece of software ... to protect existing behavior of
legacy code against unintended changes." Term coined by **Michael Feathers** (*Working
Effectively with Legacy Code*). Method: generate a large, diverse set of inputs, run them
through the **current** engine, and record outputs as the "Golden Master"; refactors must
reproduce those outputs exactly.
**Sources**: <https://en.wikipedia.org/wiki/Characterization_test>,
<https://chicio.medium.com/golden-master-testing-aka-characterization-test-a-powerful-tool-to-win-your-fight-against-legacy-1ca590f219a1>,
<https://blog.thecodewhisperer.com/permalink/surviving-legacy-code-with-golden-master-and-sampling>
— **Confidence: High**

**Application here**: this is the **prerequisite** for behavior preservation. Before any
change, capture a golden master of `(PricingContext) -> computed charge` across a broad
matrix of inputs (procedure codes, discount/surcharge/tax permutations, rounding edge
cases). It becomes the regression gate for every strangler step and validates the
shadow-run.

---

## Recommended migration sequence (synthesis of the three patterns)
1. **Characterize** — build the golden-master suite against the current engine (lock
   behavior; satisfies the `>70%` coverage + behavior-preservation constraints).
2. **Extract a seam** — introduce a `BillingCalculator` facade in front of the legacy
   engine (no behavior change).
3. **Strangle stage-by-stage** — reimplement each pipeline stage as typed Java + DB/
   Flyway-driven tables, behind the facade.
4. **Shadow-run** — compute both legacy and new in parallel, return legacy, alert on
   deltas, until deltas are zero on real traffic.
5. **Flip + remove legacy** — switch to the new path; delete the legacy class and the
   broken Groovy hook.
All steps are individually reversible (flag/route toggle), giving low blast radius.
— **Confidence: High**
