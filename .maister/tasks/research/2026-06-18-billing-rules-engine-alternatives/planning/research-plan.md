# Research Plan: Modern Alternatives to the Legacy BillingRulesEngine

## Research Overview

**Research question**: What are modern alternatives to our legacy `BillingRulesEngine` and how could we migrate?

**Research type**: Mixed
- **Technical** — Map the current engine, its inputs (`PricingContext`), the Groovy scripting hook, callers, and tests so behavior is fully understood before proposing change.
- **Literature** — Survey modern JVM approaches to pricing/rules computation (rule engines, lightweight DSLs, decision tables, data-driven config) and best practices.
- **Migration** — Identify viable, incremental migration paths (strangler-fig, parallel-run/shadow comparison, characterization-test harness) with risk assessment.

**Scope** (from research-brief.md)
- **Included**: catalog of alternatives; trade-off analysis against this project's constraints; migration strategies; concrete integration points in this codebase.
- **Excluded**: actual implementation/coding; changing business pricing values; frontend changes beyond API-surface notes.
- **Constraints**: must fit Spring Boot 3.2.5 / Java 22 (no preview) / PostgreSQL 14 / Flyway append-only; constructor injection + feature-package layering; `./mvnw verify` gate; >70% coverage target; minimal-dependency preference; behavior preservation (no silent change to computed charges).

## Methodology

A three-track mixed methodology executed by parallel gatherers, then synthesized:

1. **Current-state characterization (technical)** — Read the engine and every coupling point. Catalog the pipeline stages (`resolveBaseCharge → applyAdjustments → applyDiscounts → applySurcharges → applyTax → round → applyLegacyScript`), the hardcoded data tables, the `PricingContext` input shape, and the broken Groovy hook. Capture exact integration points (`InvoiceService`, `BillingCalculator`) and existing test coverage as the baseline for behavior-preservation.

2. **Constraint mapping (configuration)** — Confirm what the stack already provides (Groovy dependency, MapStruct, Caffeine, Flyway, profile config) so alternatives are evaluated against real, not assumed, constraints. Establishes whether a candidate adds a dependency or reuses existing tooling.

3. **Options survey (literature)** — Survey modern alternatives and best practices for JVM billing/rules computation, scored against this project's constraints. Cross-reference vendor/library docs for maintenance status, licensing, Java 22 / Spring Boot 3.2 compatibility, and operational fit.

4. **Migration design (synthesis)** — Combine the above into 2-3 concrete migration paths with incremental rollout (strangler-fig + shadow/parallel-run), a characterization-test strategy to lock current behavior, and a recommendation aligned with project standards and the roadmap's "Billing rules documentation / evaluate migrating opaque logic to testable Java" item.

**Fallback strategies**: If external sources on a given engine are thin, rely on context7/library docs and primary project-doc constraints; if the broken Groovy hook's runtime behavior is ambiguous from source, characterize it via the existing tests rather than re-deriving.

## Data Sources (summary; see sources.md for full inventory)

- **Codebase**: `legacy/BillingRulesEngine.java`, `billing/InvoiceService.java`, `billing/BillingCalculator.java`, billing model entities, billing + legacy tests.
- **Configuration**: `backend/pom.xml`, `legacy-context.xml`, `scripts/BillingAdjustment.groovy`, `application*.yaml`, Flyway `V1__`–`V10__`.
- **Documentation**: project vision/roadmap/tech-stack/architecture; backend + global standards.
- **External**: modern JVM rule-engine / DSL / decision-table / data-driven approaches and migration best practices.

## Research Phases

1. **Broad discovery** — Locate all references to the engine, the scripting hook, and billing computation; map directory structure of the billing domain.
2. **Targeted reading** — Read the engine pipeline, `PricingContext`, callers, scripting config, and tests; record exact signatures and coupling.
3. **Deep dive** — Trace the charge computation end-to-end (encounter → context → engine → invoice item); confirm the Groovy signature mismatch and fallback path; map data tables that would need to become data.
4. **Verification** — Cross-reference current-state facts against tests; validate each candidate alternative against confirmed constraints; ensure migration paths preserve behavior (characterization/shadow).

## Analysis Framework

- **Current-state model**: pipeline stages, inputs, hardcoded data, coupling points, test baseline.
- **Options comparison matrix**: for each alternative — fit to stack, new-dependency cost, testability, auditability/data-driven-ness, Java 22 / Spring Boot 3.2 compatibility, maintenance status, learning curve, behavior-preservation friendliness.
- **Migration risk assessment**: per path — blast radius, reversibility, rollout granularity (strangler-fig), verification approach (characterization tests + shadow/parallel-run), rollback.
- **Recommendation**: ranked options + recommended path, justified against standards (minimal dependency, testability, feature-package layering) and roadmap.

## Gathering Strategy

### Instances: 4 (max 8)

| # | Category ID | Focus Area | Tools | Output Prefix |
|---|-------------|-----------|-------|---------------|
| 1 | codebase | Current engine, coupling/integration points, billing domain model, existing tests | Glob, Grep, Read | `codebase-` |
| 2 | configuration | Build deps, Groovy/scripting wiring, Flyway, profile config | Read, Grep, Glob | `config-` |
| 3 | external | Modern JVM rule engines / DSLs / decision tables / data-driven approaches + migration best practices | WebSearch, WebFetch, context7 | `external-` |
| 4 | documentation | Project docs (roadmap/architecture/tech-stack) + standards relevant to billing & migration | Read, Grep | `docs-` |

### Category 1 — codebase (`codebase-`)
Sub-questions:
1. What is the exact charge-computation pipeline in `BillingRulesEngine` (stages, order, magic multipliers, tax/holiday/after-hours logic) and which data lives in the `static {}` tables?
2. What is the shape of `PricingContext` (all ~23 fields) and how is it built in `InvoiceService.buildPricingContext`?
3. Who calls the engine and how (`InvoiceService`, and any path through `BillingCalculator`/`EncounterService`)? What is the resulting `Invoice`/`InvoiceItem` write?
4. How does `applyLegacyScript` resolve and invoke `legacyBillingAdjuster`, and what is the exact fallback (`amount + 12.34`) trigger?
5. What behavior do `BillingRulesEngineTest` and `InvoiceServiceTest` currently pin down (the characterization baseline)?
6. What are clean seams for a strangler-fig boundary (interface extraction points around the engine call)?

### Category 2 — configuration (`config-`)
Sub-questions:
1. What does `pom.xml` already provide (Groovy 3.0.19, MapStruct, Caffeine, Flyway, Testcontainers) that a candidate could reuse instead of adding a dependency?
2. How is the Groovy script wired (`legacy-context.xml` `ResourceScriptFactoryBean`), and what does `BillingAdjustment.groovy` actually define vs. what is invoked?
3. What billing-relevant schema/data exists across Flyway `V1__`–`V10__` (procedures, pricing) that a data-driven approach could target via a new `V11__`?
4. What profile/config (`application*.yaml`) affects billing behavior, caching, or scripting?
5. Are there constraints (ddl-auto: none, append-only Flyway) that shape how a data-driven rules table could be introduced?

### Category 3 — external (`external-`)
Sub-questions:
1. What modern JVM rule/decision approaches fit a Spring Boot 3.2 / Java 22 monolith (e.g., Drools/KIE, Easy Rules, MVEL/SpEL expression rules, decision tables, plain-Java strategy + DB-driven config)?
2. For each: maintenance status, license, Spring Boot 3.2 / Java 22 compatibility, dependency weight, testability, auditability/data-driven capability?
3. What are documented best practices for replacing embedded scripting (Groovy) with data-driven or typed-rule configuration?
4. What are recognized patterns for migrating a legacy calculation engine safely (strangler-fig, parallel-run/shadow comparison, characterization/golden-master tests)?
5. What are the trade-offs of "no new engine" (refactor to typed Java services + DB/Flyway-driven pricing tables) vs. adopting a rule-engine library, for a small team?

### Category 4 — documentation (`docs-`)
Sub-questions:
1. What does the roadmap say about billing-rules documentation and migrating opaque logic to testable Java (priority, intent)?
2. Which standards constrain the solution (backend `project-conventions`, `models`, `migrations`, `queries`; global `minimal-implementation`, `coding-style`, `testing`)?
3. What does architecture/tech-stack mandate about layering, dependency injection, Flyway, and Java 22 (no preview)?
4. What testing standards apply (>70% coverage, builders, `AbstractIntegrationTest`, JUnit5/Mockito) that the migration verification must satisfy?
5. Does any project doc already describe the billing domain or external pricing dependencies that affect options?

### Rationale
The four categories map directly to the four constraint surfaces of a migration decision: (1) what we have today and what we must not break, (2) what the build/runtime already permits, (3) what the industry offers, and (4) what the team's standards/roadmap require. They are non-overlapping and parallelizable; external research is isolated to one instance so web latency does not block code/config analysis. Four instances is sufficient — the billing domain is small and well-scoped, so additional gatherers would yield diminishing returns.

## Success Criteria

- Current-state model complete: pipeline, `PricingContext`, all coupling points, Groovy hook behavior, and test baseline documented with file/line citations.
- Evidence-cited catalog of viable alternatives with pros/cons scored against this project's confirmed constraints.
- All current coupling/integration points for the engine identified.
- At least 2-3 concrete migration paths, each with risk assessment and an incremental rollout approach (strangler-fig + behavior-preservation/shadow verification).
- A recommendation aligned with project standards (minimal dependency, testability, feature-package layering) and the roadmap's billing-rules item.

## Expected Outputs

- Research report cataloging alternatives, current-state coupling, and 2-3 migration paths with risks.
- A recommended migration path with rationale tied to standards/roadmap.
- A characterization-test / behavior-preservation strategy outline (no implementation).
- API-surface impact notes (if any) for downstream consumers.
