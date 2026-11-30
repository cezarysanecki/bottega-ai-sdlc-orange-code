# Findings: Roadmap & Vision — Billing Rules Migration Intent

Research question: "What are modern alternatives to our legacy BillingRulesEngine and how could we migrate?"

## Finding 1: Roadmap explicitly scopes billing-rules work (Medium priority)
**Source**: `.maister/docs/project/roadmap.md:19`
**Evidence**:
> **Billing rules documentation** — Document the Groovy `BillingRulesEngine` rules; evaluate migrating opaque logic to testable Java.
**Context**: This is the single most directly relevant statement to the research question. It establishes two intents in order: (1) DOCUMENT the existing Groovy rules first, then (2) EVALUATE migrating "opaque logic" to "testable Java." The recommendation must frame migration as a documented-then-migrated path, and the explicit target is plain testable Java — not another scripting/DSL layer.
**Confidence**: High (100%) — direct, verbatim roadmap line item.

## Finding 2: Billing-rules work is Medium priority, behind quality stabilization
**Source**: `.maister/docs/project/roadmap.md:10`, `.maister/docs/project/roadmap.md:12-15`, `.maister/docs/project/roadmap.md:17-20`
**Evidence**:
> The overarching goal is **quality stabilization**. (line 10)
> ### High Priority — Backend test coverage ... toward the 70% target ... CI/CD pipeline (lines 12-15)
> ### Medium Priority — ... Billing rules documentation ... (lines 17-20)
**Context**: Billing-rules migration sits under Medium priority, beneath High-priority items (backend test coverage to 70%, frontend coverage, CI/CD). The migration recommendation should be scoped to align with the overarching "quality stabilization" theme — i.e. it should IMPROVE testability/clarity, not add ambitious new capability. A heavyweight rules-engine (e.g. Drools) would arguably conflict with the stabilization theme; a testable-Java refactor aligns directly.
**Confidence**: High (100%) — direct priority placement.

## Finding 3: Groovy dynamic scripting is the current rationale to be re-evaluated
**Source**: `.maister/docs/project/tech-stack.md:22-24`
**Evidence**:
> ### Groovy (3.0.19)
> - **Usage**: Billing rules and adjustments (`legacy/BillingRulesEngine` + `scripts/BillingAdjustment.groovy`).
> - **Rationale**: Dynamic scripting allows billing-adjustment rules to evolve without recompiling the application.
**Context**: The documented benefit of the current approach is runtime evolvability (change rules without recompiling/redeploying). Any migration to "testable Java" (roadmap line 19) trades this dynamic-evolution property for compile-time safety and testability. The recommendation must explicitly address this trade-off: if rules genuinely need to change without redeploy, a pure-Java migration removes that; if they rarely change, testable Java is a net win. This is the central decision the research must resolve.
**Confidence**: High (100%) — direct tech-stack rationale.

## Finding 4: Groovy is labeled "legacy"; package naming signals deprecation intent
**Source**: `.maister/docs/project/architecture.md:21`, `.maister/docs/project/tech-stack.md:23`
**Evidence**:
> `Encounter`, `Invoice`, `Procedure` entities; `legacy/BillingRulesEngine` driving `scripts/BillingAdjustment.groovy`. (architecture.md:21)
**Context**: The engine lives under a `legacy/` package, the same naming convention used for the jQuery FullCalendar code that the roadmap targets for replacement (roadmap.md:23). The `legacy/` placement is a documented signal that this code is a deprecation/replacement candidate, supporting the migration framing.
**Confidence**: High (95%) — strong inference from consistent `legacy/` naming convention across docs.

## Finding 5: Vision reiterates documenting Groovy billing rules under quality stabilization
**Source**: `.maister/docs/project/vision.md:16`, `.maister/docs/project/vision.md:20`
**Evidence**:
> The current focus is **quality stabilization** (line 16)
> Improve API documentation (REST contracts / OpenAPI) and document the Groovy billing rules. (line 20)
**Context**: Vision confirms the roadmap intent at the goals level — documenting Groovy billing rules is an explicit 6–12 month goal. Vision stops at "document" and does not itself mention migration; the migration intent is roadmap-specific (roadmap.md:19). Recommendation should treat documentation as the firmly-committed step and migration as the "evaluate" step.
**Confidence**: High (100%) — direct vision goal line.

## Finding 6: No external pricing dependency documented for billing adjustments
**Source**: `.maister/docs/project/architecture.md:49-53`, `.maister/docs/project/architecture.md:28-31`
**Evidence**:
> ## External Integrations — Insurance eligibility — REST ... Telehealth — SOAP ... PDF export — REST ... Database — PostgreSQL 14 (lines 49-53)
> ### Backend — `integration` ... `InsuranceEligibilityClient` (REST) ... (lines 28-31)
**Context**: The documented external integrations are insurance *eligibility*, telehealth, and PDF export — none is described as a pricing/rate engine. The billing *adjustment* logic is documented as internal Groovy script (architecture.md:21), with no external pricing service feeding it. This means migration options are NOT constrained by an external pricing API contract; the rules are self-contained internal logic, which broadens viable alternatives (plain Java strategy classes, internal rule tables, etc.). Note: insurance *eligibility* may indirectly affect billing inputs but is not documented as a pricing source.
**Confidence**: Medium (75%) — based on absence of any documented pricing dependency; codebase-category gatherer should confirm no pricing call exists inside the billing flow.
