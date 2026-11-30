# Research Brief

## Research Question
What are modern alternatives to our legacy `BillingRulesEngine` and how could we migrate?

## Research Type
**Mixed** — combines:
- **Technical**: understand the current `BillingRulesEngine` implementation, its coupling points and behavior.
- **Literature**: survey modern approaches to rules/pricing engines (rule engines, DSLs, data-driven configuration, decision tables).
- **Migration**: identify viable migration paths from the current state to a chosen target, with risk and strangler-style incrementality.

## Background (current state, evidence-based)
The legacy engine lives at `backend/src/main/java/com/clinictraining/legacy/BillingRulesEngine.java`
(`@Component`, 616 lines) and computes a per-procedure charge via a fixed pipeline:
`resolveBaseCharge → applyAdjustments → applyDiscounts → applySurcharges → applyTax → round → applyLegacyScript`.

Key observations from the code:
- **Hardcoded data tables** in a `static {}` block: `LEGACY_PRICING_TABLE`, `PROCEDURE_FAMILIES`,
  `DISCOUNT_RULES`, `SURCHARGE_RULES` — pricing/rules are baked into bytecode, not data.
- **Large nested `switch` logic** per procedure family with magic multipliers (e.g. `1.15`, `0.90`, `1.40`).
- **A wide `PricingContext`** inner class (~23 fields) acting as the rule input.
- **Groovy scripting hook** (`applyLegacyScript`) resolves a Spring bean `legacyBillingAdjuster` and reflectively
  invokes `adjust(amount, procedureCode, context)`. The script at
  `backend/src/main/resources/scripts/BillingAdjustment.groovy` only defines `adjust(amount)` (signature mismatch),
  so the call path likely fails and the **hardcoded fallback `amount + 12.34`** is applied.
- Tax rates, holiday rules, after-hours/weekend surcharges all hardcoded.

This makes pricing changes a code change + redeploy, hard to test, hard to audit, and risky.

## Scope
### Included
- Catalog of modern alternatives to the hand-rolled engine (e.g. JVM rule engines, lightweight DSL, decision tables,
  data-driven config in DB/Flyway, MapStruct/plain-service refactor).
- Trade-off analysis against this project's constraints (Spring Boot monolith, Java 22, PostgreSQL, Flyway, team size).
- Migration strategies (strangler-fig, parallel-run/shadow comparison, characterization-test harness).
- Concrete integration points in this codebase (callers of `BillingRulesEngine`, billing domain model, tests).

### Excluded
- Actual implementation/coding of the replacement (this is research only).
- Re-pricing or changing business pricing values themselves (we preserve current behavior).
- Frontend changes beyond noting any API surface impact.

### Constraints
- Must fit existing stack: Spring Boot, Java 22 (no preview APIs), PostgreSQL 14, Flyway append-only migrations.
- Standards: constructor injection, feature-package layering, `./mvnw verify` gate, >70% coverage target.
- Minimal-dependency preference (per global standards); any new library must be justified.
- Behavior preservation: migration must not silently change computed charges (characterization tests / shadow run).

## Success Criteria
- A clear, evidence-cited catalog of viable alternatives with pros/cons for THIS project.
- Identification of all current coupling/integration points for the engine.
- At least 2-3 concrete migration paths with risk assessment and incremental rollout approach.
- A recommendation aligned with project standards and roadmap (billing-rules documentation is a roadmap item).

## Project Documentation Paths (from .maister/docs/INDEX.md)
- `.maister/docs/project/vision.md`
- `.maister/docs/project/roadmap.md`
- `.maister/docs/project/tech-stack.md`
- `.maister/docs/project/architecture.md`
