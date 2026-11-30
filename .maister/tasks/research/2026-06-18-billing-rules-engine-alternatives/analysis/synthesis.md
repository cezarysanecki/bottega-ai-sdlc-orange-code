# Synthesis: Modern Alternatives to the Legacy BillingRulesEngine

Reasoning log, cross-source triangulation, and confidence assessment.
Synthesizes 16 finding files across four gatherer categories (codebase, config, docs, external).

## Research Question

What are modern alternatives to our legacy `BillingRulesEngine`, and how could we migrate?

## Executive Summary

The legacy `BillingRulesEngine` is a single linear pipeline whose pricing "rules" are hardcoded into bytecode (four `static {}` maps plus inline magic multipliers), with a Groovy scripting extension point that is dead code. Triangulation across codebase and config gatherers establishes — at high confidence — that the entire scripting subsystem reduces to a flat `+12.34` per line item (the bean is never registered, the exception is swallowed, the fallback always fires; and even if wired, the method arity is mismatched). A second high-confidence narrowing is that only 5 of 24 `PricingContext` fields are populated in production, so the bulk of the rich adjustment logic is unreachable through `generateInvoice`. Together these two facts dramatically shrink the behavior a replacement must reproduce.

The external options survey, weighed against this project's confirmed constraints (Spring Boot 3.2.5 / Java 22, append-only Flyway, `ddl-auto: none`, minimal-dependency standard, >70% coverage, behavior preservation), converges on **plain testable Java (a `ChargeCalculator` strategy) backed by DB/Flyway-driven pricing tables** as the best fit. This requires zero new dependencies, aligns verbatim with the roadmap ("evaluate migrating opaque logic to testable Java", roadmap.md:19) and the minimal-implementation standard, and is the easiest target for golden-master characterization tests. Camunda 7 (Apache-2.0) DMN decision tables are the fallback only if rules later grow complex or need non-developer editing; Drools is over-powered for a linear pipeline; SpEL/MVEL scripting is explicitly counter-indicated because it re-creates the exact opacity/RCE problem we are removing.

The recommended migration sequence is the literature-standard combination: (1) golden-master characterization suite to lock current behavior, (2) extract a `ChargeCalculator` interface seam at the single call site, (3) strangle stage-by-stage into typed Java + a `V11__` rules table, (4) shadow/parallel-run against real traffic until deltas are zero, (5) flip and delete the legacy engine and the broken Groovy hook.

## Cross-Source Triangulation

Each major claim corroborated by at least two independent gatherers, with the supporting citations and a confidence level.

### T1 — The Groovy scripting subsystem is dead code; net effect is a flat +12.34 (Confidence: HIGH)

Three independent lines of evidence agree:
- **Codebase** (`codebase-callers-and-writes.md`): `applyLegacyScript` calls `getBean("legacyBillingAdjuster")` (BillingRulesEngine.java:466), swallows any exception at DEBUG (:476-478), and returns the fallback `amount.add("12.34")` (:480).
- **Config** (`config-groovy-wiring-and-mismatch.md`): the bean is declared only in `legacy-context.xml:6-9`, which is never `@ImportResource`-ed (`grep` for `ImportResource` over `backend/src/main/java` returns nothing). So `getBean` throws `NoSuchBeanDefinitionException` on every call.
- **Config** (signature mismatch, secondary failure): script defines `adjust(BigDecimal)` (1 arg, `BillingAdjustment.groovy:4`) but the engine invokes `adjust(amount, procedureCode, context)` (3 args, BillingRulesEngine.java:468) — `MissingMethodException` even if the bean existed.

Triangulated conclusion: the only observable contribution of the entire Groovy/XML/reflection subsystem is `+12.34` per line item. The replacement can delete `legacy-context.xml`, `BillingAdjustment.groovy`, the `org.codehaus.groovy` dependency, and the `ApplicationContext`-based reflection. Whether `+12.34` itself is preserved is a deliberate decision (it is almost certainly a latent bug, but characterization must capture it before any choice is made).

### T2 — Only 5 of 24 PricingContext fields are populated in production (Confidence: HIGH)

- **Codebase** (`codebase-pricing-context.md`): `PricingContext` has 24 fields/accessors (BillingRulesEngine.java:518-615; the brief's "~23" is corrected to 24). The single production builder `InvoiceService.buildPricingContext` (:93-113) sets only `serviceDateTime`, `patientAge`, `state`, `selfPay`, `contractedInsurance`.
- **Codebase** (`codebase-tests-and-strangler-seam.md`): the other ~19 setters are exercised only in tests; no production path sets them.

Triangulated conclusion: in production the engine effectively reduces to `base charge -> (no family adjustments) -> selfPay/insurance/senior discounts -> date-derived surcharges -> tax -> round -> +12.34`. Most of `applyAdjustments` (radiology/lab/telehealth/procedure modifiers, complexity, firstVisit, customDiscount, taxExempt, urgent, statOrder) is unreachable via `generateInvoice`. This is the single biggest scope reducer for the migration.

### T3 — There is exactly one production caller / a clean single strangler seam (Confidence: HIGH)

- **Codebase** (`codebase-callers-and-writes.md`): `BillingRulesEngine.calculateCharge` is called only by `InvoiceService.generateInvoice` (InvoiceService.java:72-75); grep confirms no other call site.
- **Codebase** (`codebase-billing-rules-engine.md` + `codebase-callers-and-writes.md`): `BillingCalculator.estimateCharge` is a separate, parallel estimator injected into `BillingController` but never invoked — dead, not the production path.
- **Docs** (`docs-architecture-and-techstack.md`, Finding 5): the controller→service→repository delegation pattern makes the service boundary the natural swap point.

Triangulated conclusion: a single `ChargeCalculator` interface extracted at InvoiceService.java:72 gives a one-site strangler seam with zero caller changes. Secondary seam: the existing `getOverrideCost` short-circuit (:70-76) already bypasses the engine and can host a router/feature flag for shadow runs.

### T4 — A data-driven / typed-Java approach needs ZERO new dependencies (Confidence: HIGH)

- **Config** (`config-stack-and-dependencies.md`): Spring Data JPA, Flyway, PostgreSQL, Caffeine, MapStruct, Testcontainers, AOP, and SpEL (transitive) are all already on the classpath (backend/pom.xml). Only a third-party rule engine (Drools/Easy Rules/Camunda) would add a dependency.
- **Docs** (`docs-architecture-and-techstack.md`, Finding 3): tech-stack documents Caffeine cache and AOP audit aspects as available infrastructure to reuse.
- **External** (`external-rule-engine-options.md`, Option E): plain Java + DB/Flyway is "trivially Spring Boot 3.2 / Java 22 compatible and fully under the team's control."

### T5 — Standards and roadmap explicitly point to "testable Java", and bias against heavyweight engines (Confidence: HIGH)

- **Docs** (`docs-roadmap-and-vision.md`, Findings 1-2): roadmap.md:19 reads "Document the Groovy `BillingRulesEngine` rules; evaluate migrating opaque logic to testable Java." Medium priority under the "quality stabilization" theme (roadmap.md:10).
- **Docs** (`docs-standards-constraints.md`, Finding 5): minimal-implementation.md:14-16 explicitly says "Skip factories, strategies, or adapters unless there's an immediate need" — a direct argument against adopting Drools/Kogito or an elaborate framework.
- **Docs** (`docs-testing-standards.md`, Findings 1-2): >70% coverage; JUnit 5 + Mockito `should{Behavior}` style fits plain Java far better than an external engine idiom.

### T6 — The legacy pipeline is linear, which the literature says favors plain code (Confidence: HIGH)

- **Codebase** (`codebase-billing-rules-engine.md`): strict linear order `resolveBaseCharge → applyAdjustments → applyDiscounts → applySurcharges → applyTax → round → applyLegacyScript`.
- **External** (`external-comparison-and-tradeoffs.md`, `external-rule-engine-options.md` Option E): authoritative guidance (InfoQ, Waylay) — rule engines pay off only for complex, interdependent, frequently-changing, non-developer-edited rules; a linear pipeline is "usually better" as plain Java.

## Patterns and Themes

### Pattern 1 — "Rules baked into bytecode" (Architectural anti-pattern)
Four `static {}` maps (`LEGACY_PRICING_TABLE`, `PROCEDURE_FAMILIES`, `DISCOUNT_RULES`, `SURCHARGE_RULES`, BillingRulesEngine.java:34-98) plus inline magic multipliers (:171-310) and hardcoded tax/holiday/after-hours logic make every pricing change a code change + redeploy. Prevalence: pervasive (the entire rule surface). Quality: low (un-auditable, un-configurable). This is the explicit migration target (move to data).

### Pattern 2 — "Dead extension point masked by a swallowing catch" (Implementation anti-pattern)
The Groovy hook (T1) is non-functional but invisible because the exception is swallowed and a fallback fires. Prevalence: isolated (one method) but financially material (`+12.34` on every line item). Quality: very low (silent, untested, doubly-broken).

### Pattern 3 — "Wide context, narrow usage" (Design smell)
A 24-field `PricingContext` of which only 5 fields flow in production (T2). Prevalence: the whole input contract. Quality: misleading — the surface implies far more capability than is exercised.

### Pattern 4 — "Weak assertions that don't pin behavior" (Test smell)
Existing tests assert only `> 0` / `>= base` / `notNull` and stub `getBean` to null (`codebase-tests-and-strangler-seam.md`). They would NOT catch a reimplementation that changes prices. Prevalence: both billing test files. Quality: low — no golden master exists, so a characterization suite is a hard prerequisite.

### Pattern 5 — "Latent dead branches" (Characterization-sensitive bugs)
LAB `panelSize >= 10` (`×0.85`) and telehealth `duration > 60` (`×1.50`) are unreachable because broader conditions are checked first (BillingRulesEngine.java:251-255, :276-280). A clean reimplementation would silently change prices unless these are intentionally reproduced — though note (T2) they are also unreached in production today.

## Key Insights

1. **The migration is far smaller than the 616-line file suggests.** Combining T1 (scripting = +12.34) and T2 (5 of 24 fields used) means the production-observable behavior is a short, well-bounded pipeline. *Implication*: a characterization suite over the realistic input space is tractable, and the typed-Java reimplementation is modest. *Confidence: HIGH.*

2. **The single call site makes this a textbook strangler-fig.** One interface extraction at InvoiceService.java:72 + the existing `getOverrideCost` bypass gives a low-blast-radius, reversible cut-over. *Confidence: HIGH.*

3. **The "no-recompile rule evolution" benefit Groovy was meant to provide is currently fictional** (the hook is dead, T1). A DB/Flyway-driven table actually delivers data-driven rule changes (values as rows, audited via migrations) — recovering the documented benefit (tech-stack.md:22-24) without arbitrary code execution. *Confidence: HIGH.*

4. **Adopting any new scripting/expression engine (SpEL/MVEL/Groovy) would re-create the exact problem being removed** — opacity, untestability, and RCE risk (`external-scripting-and-data-driven.md`, `external-rule-engine-options.md` Option D; OWASP/CVE-2022-22963). For healthcare billing this is counter-indicated. *Confidence: HIGH.*

5. **Characterization must precede any change.** The current tests are not a safety net (Pattern 4). The first deliverable of the migration is a golden-master suite — which also advances the High-priority roadmap goal of raising backend coverage toward 70%. *Confidence: HIGH.*

## Relationships and Dependencies

- Public API → `generateInvoice`: REST `BillingController.generate` (POST `/api/invoices/generate`, :80-85), GraphQL `ClinicQueryResolver.generateInvoice` (:146-147), and `DataBootstrapRunner` (:152) all drive pricing through the one call site.
- `InvoiceService.generateInvoice` (:42-91) → `buildPricingContext` (:93-113) → `billingRulesEngine.calculateCharge` (:72) → writes `InvoiceItem.unit_amount`; `legacy_tax_cents=183` is a fixed magic constant unrelated to engine tax.
- `BillingRulesEngine` → `ProcedureRepository.findByProcedureCode` (:142-148) is the ONLY DB dependency in pricing today (a base-charge lookup); everything else is in-memory static data.
- Data-driven target: a new `V11__` migration → `billing_rule`/pricing tables FK to `procedures(procedure_code)` (V2__core_domain.sql:82-87), optionally `@Cacheable` via Caffeine (`CacheConfig.java`).

## Gaps and Uncertainties

- **Java 22 / Spring Boot 3.2.5 certification for third-party engines — MEDIUM confidence.** External vendors confirm Spring Boot 3 / Java 17 integrations but do not all publish a 3.2.5/Java 22 matrix (Drools 10.2.0, Camunda DMN). Must be pinned/verified before adoption. This uncertainty does NOT affect the recommended plain-Java option (native compatibility).
- **Camunda licensing — MEDIUM-HIGH confidence.** Camunda 7 DMN is Apache-2.0; Camunda 8 Self-Managed is Camunda License 1.0 (paid for production since Oct 2024). If Camunda is ever chosen, the exact artifact license must be confirmed (pick C7 DMN).
- **Code-set reconciliation — HIGH confidence it's needed.** DB `procedures` codes (`XR-101`, `TEL-200`, `GEN-001`; V2__core_domain.sql:147-150) differ from the engine's hardcoded codes (`99201`, `XR-CHEST`, ...; BillingRulesEngine.java:35-59). A data-driven V11 must reconcile or map these.
- **Whether `+12.34` and the two dead branches should be preserved — OPEN (product decision).** Characterization must capture current behavior; the team then decides intentionally whether to keep or correct these latent bugs.
- **No external pricing dependency — MEDIUM confidence** (docs-based, `docs-roadmap-and-vision.md` Finding 6) but corroborated by codebase finding that the only DB pricing dependency is the procedure base-cost lookup. Insurance *eligibility* is not a pricing source.

## Synthesis by Framework (Mixed: Technical + Literature + Migration)

- **Technical (current-state):** linear pipeline, hardcoded data, dead Groovy hook, narrowed effective scope (5/24 fields), single seam, weak test baseline. All HIGH confidence.
- **Literature (options):** plain Java + DB/Flyway = best fit; Camunda 7 DMN = fallback; Drools = over-powered; Easy Rules = light but opacity + frozen upstream; SpEL/MVEL = avoid. Status/license HIGH; Java 22 matrix MEDIUM.
- **Migration (design):** characterize → seam → strangle stage-by-stage → shadow-run → flip+delete. All steps individually reversible. HIGH confidence (Fowler/Feathers/Zalando-cited).

## Conclusions

1. **Primary:** Replace the legacy engine with a plain typed-Java `ChargeCalculator` strategy backed by a DB/Flyway-driven rules table — zero new dependencies, aligned with the roadmap and minimal-implementation standard, highest testability. *Confidence: HIGH.*
2. **Primary:** Migrate via strangler-fig behind a single `ChargeCalculator` interface, gated by a golden-master characterization suite and a shadow/parallel-run, so charges cannot silently change. *Confidence: HIGH.*
3. **Secondary:** Delete the entire Groovy/XML/reflection scripting subsystem; its only effect is a flat `+12.34` whose preservation is a deliberate decision. *Confidence: HIGH.*
4. **Secondary:** Keep Camunda 7 (Apache-2.0) DMN decision tables as a documented fallback only if rules later become complex or need non-developer editing. *Confidence: MEDIUM-HIGH.*

**Overall confidence: HIGH** for current-state facts and the recommendation; **MEDIUM** for the exact Java 22 certification rows of third-party engines (not on the recommended path) and the Camunda 8 licensing caveat.
