# Research Report: Modern Alternatives to the Legacy BillingRulesEngine

- **Research type:** Mixed (Technical current-state + Literature options survey + Migration design)
- **Date:** 2026-06-18
- **Researcher:** maister research workflow (research-synthesizer)
- **Research question:** What are modern alternatives to our legacy `BillingRulesEngine`, and how could we migrate?

## Table of Contents

1. Executive Summary
2. Research Objectives
3. Methodology
4. Current-State Model
5. Catalog of Modern Alternatives (with comparison matrix)
6. Migration Paths (with risk assessment)
7. Recommendation
8. Confidence Levels and Open Questions
9. Appendices

---

## 1. Executive Summary

The legacy `BillingRulesEngine` (`backend/src/main/java/com/clinictraining/legacy/BillingRulesEngine.java`, 616 lines, `@Component`) computes a per-procedure charge through a fixed linear pipeline. Its pricing "rules" are hardcoded into bytecode — four `static {}` maps plus inline magic multipliers and hardcoded tax/holiday/surcharge logic (BillingRulesEngine.java:34-98, :171-310). Pricing changes therefore require a code change and redeploy, and the logic is hard to test and audit.

Two findings sharply narrow the real problem. First, the Groovy scripting extension point is **dead code**: the bean is never registered (`legacy-context.xml` is never imported), the `getBean` exception is swallowed, and a hardcoded fallback `+12.34` per line item always fires — and even if wired, the method arity is mismatched (`adjust/1` vs `adjust/3`). Second, only **5 of 24** `PricingContext` fields are populated in production, so most of the rich adjustment logic is unreachable through the one production caller, `InvoiceService.generateInvoice`.

Evaluated against this project's confirmed constraints (Spring Boot 3.2.5 / Java 22, append-only Flyway, `ddl-auto: none`, minimal-dependency standard, >70% coverage, behavior preservation), the recommended alternative is **plain testable Java — a `ChargeCalculator` strategy — backed by a DB/Flyway-driven pricing table**. It adds zero dependencies, matches the roadmap verbatim ("evaluate migrating opaque logic to testable Java", roadmap.md:19), satisfies the minimal-implementation standard, and is the easiest target for golden-master tests. Camunda 7 (Apache-2.0) DMN decision tables are a documented fallback only if rules later grow complex or need non-developer editing. The migration follows a strangler-fig sequence — characterize, extract a seam, strangle stage-by-stage, shadow-run, then flip and delete the legacy engine and the broken Groovy hook.

---

## 2. Research Objectives

- **Primary question:** What are modern alternatives to the legacy `BillingRulesEngine`, and how could we migrate?
- **Sub-questions:** What exactly does the engine do today and where is it coupled? What is its real (production-observable) behavior? What modern JVM options exist and how do they score against THIS project's constraints? What concrete, incremental, reversible migration paths exist?
- **Scope — included:** alternatives catalog, trade-off analysis vs. project constraints, migration strategies, concrete integration points.
- **Scope — excluded:** implementing the replacement, changing business pricing values, frontend changes beyond API-surface notes.

---

## 3. Methodology

Four parallel gatherers (codebase, configuration, documentation, external) produced 16 finding files, then this synthesis cross-referenced them. **Data sources:** 9+ backend source/config files (engine, `InvoiceService`, `BillingCalculator`, controllers/resolvers, `PricingContext`, two test files), `pom.xml`, `legacy-context.xml`, `BillingAdjustment.groovy`, `application*.yaml`, Flyway V1–V10; 4 project docs + 9 standards files; ~20 external sources (Fowler, Feathers, InfoQ, OWASP, vendor docs). **Framework:** current-state model → options comparison matrix scored against confirmed constraints → migration risk assessment.

---

## 4. Current-State Model

### 4.1 The pipeline (linear, strict order)
`calculateCharge(procedureCode, context)` (BillingRulesEngine.java:106-135):
`resolveBaseCharge` (:137-163) → `applyAdjustments` (:165-311) → `applyDiscounts` (:313-360) → `applySurcharges` (:362-410) → `applyTax` (:412-462) → `roundToNearestCent` HALF_UP (:483-485) → `applyLegacyScript` (:464-481). *Confidence: HIGH.*

Ordering note: rounding happens at :127 BEFORE the script at :129, so the returned value is a rounded amount + an un-rounded `12.34`.

### 4.2 Hardcoded data tables (the de-facto "rules")
Four `static {}` maps, class-loaded once, not configurable without recompile (BillingRulesEngine.java:34-98): `LEGACY_PRICING_TABLE` (25 codes→price), `PROCEDURE_FAMILIES` (25 codes→family), `DISCOUNT_RULES` (BULK_LAB 0.85, SENIOR 0.90, EMPLOYEE 0.75, INSURANCE_CONTRACTED 0.80, SELF_PAY 0.95), `SURCHARGE_RULES` (AFTER_HOURS 1.25, WEEKEND 1.35, HOLIDAY 1.50, URGENT 1.20, STAT_LAB 1.40). Plus inline per-family multipliers (e.g. ×1.15, ×0.90, ×1.40 at :171-310), US-centric hardcoded holidays (:506-516), and state-based tax (:412-462). The only DB dependency is the base-charge lookup `procedureRepository.findByProcedureCode` (:142-148). *Confidence: HIGH.*

### 4.3 The dead Groovy hook (net effect: +12.34 per line item)
`applyLegacyScript` (:464-481) calls `applicationContext.getBean("legacyBillingAdjuster")` (:466), invokes `adjust(amount, procedureCode, context)` reflectively (:468), swallows any exception at DEBUG (:476-478), and returns the fallback `amount.add("12.34")` (:480). The bean is declared only in `legacy-context.xml:6-9`, which is **never** `@ImportResource`-ed (grep for `ImportResource` over `backend/src/main/java` is empty) — so `getBean` throws `NoSuchBeanDefinitionException` on every call. Even if wired, the script defines `adjust(BigDecimal)` (1 arg, `BillingAdjustment.groovy:4`) vs. the 3-arg invocation → `MissingMethodException`. The subsystem is doubly broken; its only observable effect is `+12.34`. *Confidence: HIGH.*

### 4.4 Narrowed effective scope (5 of 24 PricingContext fields)
`PricingContext` (BillingRulesEngine.java:518-615) has 24 fields. The single production builder `InvoiceService.buildPricingContext` (:93-113) sets only `serviceDateTime`, `patientAge`, `state`, `selfPay`, `contractedInsurance`. The other ~19 fields are set only in tests. So in production the engine reduces to: base → (no family adjustments) → selfPay/insurance/senior discounts → date-derived surcharges → tax → round → +12.34. *Confidence: HIGH.* Two latent dead branches (LAB `panelSize>=10` ×0.85 at :251-255; telehealth `duration>60` ×1.50 at :276-280) are unreachable and characterization-sensitive.

### 4.5 Coupling points
Single production caller: `InvoiceService.generateInvoice` (:72-75) — grep confirms no other `calculateCharge` reference. Public API surface: REST `BillingController.generate` POST `/api/invoices/generate` (:80-85), GraphQL `ClinicQueryResolver.generateInvoice` (:146-147), `DataBootstrapRunner` (:152). Output lands in `InvoiceItem.unit_amount`; `legacy_tax_cents=183` is a fixed magic constant. `BillingCalculator.estimateCharge` is a parallel estimator injected into `BillingController` but never invoked — dead, not the production path. *Confidence: HIGH.*

### 4.6 Test baseline (weak — not a safety net)
Only two billing test files. `BillingRulesEngineTest` stubs `getBean(...)→null` (:62, forcing the +12.34 path) and asserts only `> 0` / `>= base` / `notNull` — it would NOT catch a reimplementation that changes prices. `InvoiceServiceTest` mocks the engine entirely, testing invoice assembly not pricing math. No exact-value golden master, no integration test for `generateInvoice`. *Confidence: HIGH.* A characterization suite is a hard prerequisite for migration.

---

## 5. Catalog of Modern Alternatives

Each option scored against this project's confirmed constraints.

| Option | Maint. status | License | SB 3.2 / Java 22 | Dep. weight | Testability | Auditability / data-driven | Fit verdict |
|---|---|---|---|---|---|---|---|
| **E. Plain Java strategy + DB/Flyway tables** | own code | N/A | Native (HIGH) | **None (reuses stack)** | **Highest** | Strong (DB rows + versioned migrations) | **Best fit** |
| **C. Camunda 7 DMN decision tables** | Active | C7 Apache-2.0; **C8 self-managed paid since Oct 2024** | SB integration documented; Java 22 unverified (MED) | Medium (+FEEL runtime) | Good | **Strong (decision tables)** | Fallback if rules grow |
| **A. Drools / Apache KIE** | Active (v10.2.0, Apr 2026) | Apache-2.0 | SB3/Java17 confirmed; 22 matrix unverified (MED) | Heavy | Good | Strong (DRL/DMN) | Over-powered for linear pipeline |
| **B. Easy Rules (j-easy)** | Upstream frozen since 2020; fork active (Jun 2024) | MIT | Lib only; MVEL needs JDK21+ fix (MED) | Very light | High (rule objects) | Medium (expr strings reintroduce opacity) | Light but upstream/maintenance risk |
| **D. SpEL / MVEL expression rules** | SpEL active (in Spring); MVEL needs 2.5.2 for JDK21+ | Apache-2.0 | SpEL native; MVEL needs fix | SpEL none; MVEL light | Medium | Low + **RCE risk** | **Avoid** (re-creates Groovy problem) |

Confidence: HIGH for status/license; MEDIUM for the exact Java 22 / Spring Boot 3.2.5 certification rows of the third-party engines (vendors confirm SB3/Java17 but do not all publish a 3.2.5/Java22 matrix). The recommended Option E is natively compatible, so that uncertainty does not affect it.

**Why E wins for this project:** the legacy pipeline is **linear** (§4.1), and authoritative guidance (InfoQ, Waylay) holds that rule engines pay off only for complex, interdependent, frequently-changing, non-developer-edited rules — a linear pipeline is "usually better" as plain Java. E adds zero dependencies (everything needed — JPA, Flyway, PostgreSQL, Caffeine, MapStruct, Testcontainers — is already on the classpath, `config-stack-and-dependencies.md`), is the highest-testability target (golden master is trivial), and delivers genuine data-driven rule changes (values as audited Flyway rows) — recovering the "no-recompile rule evolution" benefit Groovy was supposed to provide (tech-stack.md:22-24) but never did (the hook is dead).

**Why D is counter-indicated:** SpEL/MVEL evaluate dynamic code; SpEL in the default context reaches arbitrary JVM classes (CVE-2022-22963 class of RCE). For healthcare billing this is the same opacity/security profile as the broken Groovy hook we are removing (OWASP; `external-scripting-and-data-driven.md`).

---

## 6. Migration Paths

All three paths share a hard prerequisite: a **golden-master characterization suite** (Feathers) capturing `(PricingContext) → computed charge` across a broad input matrix against the CURRENT engine, since the existing tests do not pin behavior (§4.6). This also advances the High-priority roadmap goal of raising backend coverage toward 70%.

### Path 1 (RECOMMENDED) — Strangler-fig: interface seam → typed Java + DB/Flyway → shadow-run
1. **Characterize** — golden-master suite over realistic inputs (the 5 live fields plus the broader matrix); capture the `+12.34` and the two dead branches explicitly so any change is deliberate.
2. **Extract seam** — introduce `ChargeCalculator { BigDecimal calculateCharge(String, PricingContext) }`; `InvoiceService` depends on it (constructor injection already in place); the existing engine becomes `LegacyChargeCalculator`. No behavior change. Single call site = single seam (InvoiceService.java:72).
3. **Strangle** — reimplement stage-by-stage as typed Java; move the four static maps into a `V11__billing_rules.sql` table (FK to `procedures(procedure_code)`), reconciling the DB-vs-engine code sets; optionally `@Cacheable` via Caffeine.
4. **Shadow-run** — compute legacy and new in parallel (reuse the `getOverrideCost` short-circuit / a feature flag), return legacy, alert on deltas until zero over real traffic.
5. **Flip + delete** — switch `@Primary` to the new impl; delete `LegacyChargeCalculator`, `legacy-context.xml`, `BillingAdjustment.groovy`, the Groovy dependency, and the `ApplicationContext` reflection.

- **Risk:** LOW. **Incrementality:** per-stage, behind a flag. **Reversibility:** every step is a route/flag toggle; legacy stays until deltas are zero. **Verification:** golden master + shadow deltas + `./mvnw verify` (Testcontainers integration test for `generateInvoice`).

### Path 2 — Characterize then big-bang reimplement behind the same interface
Same seam and golden master, but reimplement the whole pipeline at once and cut over after the suite passes (no shadow phase). **Risk:** MEDIUM (no real-traffic validation; counter to Fowler's "avoid big bang"). **Incrementality:** low. **Reversibility:** revert the `@Primary` bean. Acceptable only because production scope is narrow (§4.4), but Path 1's shadow-run is cheap insurance for financial data.

### Path 3 — Camunda 7 DMN decision tables behind the interface
Same seam + golden master, but model pricing/discount/tax as DMN decision tables. **Risk:** MEDIUM-HIGH (new runtime/FEEL learning curve; license artifact must be confirmed as C7 Apache-2.0; Java 22 cert unverified; conflicts with minimal-implementation standard). **Incrementality/Reversibility:** good (behind the interface). **Only choose if** rules are expected to become complex/interdependent or need non-developer editing — not the current reality.

---

## 7. Recommendation

**Adopt Path 1: a plain typed-Java `ChargeCalculator` strategy backed by a `V11__` DB/Flyway rules table, migrated via strangler-fig with a golden-master characterization suite and a shadow/parallel-run.**

Rationale, tied to standards and roadmap:
- **Roadmap-aligned (verbatim):** roadmap.md:19 — "evaluate migrating opaque logic to testable Java." The `legacy/` package placement signals deprecation intent (architecture.md:21).
- **Minimal-implementation standard:** minimal-implementation.md:14-16 explicitly says skip strategies/factories/adapters and external frameworks absent immediate need — directly favoring plain Java over Drools/Camunda. Zero new dependencies (all infra already present).
- **Testability (the stated goal):** highest of all options; fits the JUnit 5 + Mockito `should{Behavior}` idiom and the >70% coverage target (testing standards Findings 1-2).
- **Auditability + recovered evolvability:** pricing as versioned Flyway rows gives a real audit trail and no-recompile *value* changes — without the RCE/opacity of any scripting/expression engine.
- **Layering compliance:** lands in the `billing` package as a `@Service`/`@Repository` with constructor injection, snake_case JPA entity, append-only `V11__` migration (backend standards Findings 1-2, 7-8).
- **Safety:** single seam + golden master + shadow-run guarantee charges cannot silently change (behavior-preservation constraint).

Keep **Camunda 7 (Apache-2.0) DMN (Path 3)** documented as the fallback only if billing rules later become complex/interdependent or require non-developer editing. Reject Drools (over-powered for a linear pipeline) and SpEL/MVEL (re-creates the Groovy opacity/RCE problem).

**Decision to surface to the team:** whether to preserve the `+12.34` per-line-item adjustment and the two dead branches (LAB `>=10`, telehealth `>60`). They are almost certainly latent bugs; characterization should capture them so the choice to keep or correct is explicit, not accidental.

---

## 8. Confidence Levels and Open Questions

**Overall confidence: HIGH** for current-state facts and the recommendation.

- HIGH: pipeline (§4.1), hardcoded tables (§4.2), dead Groovy hook = +12.34 (§4.3), 5-of-24 fields (§4.4), single seam (§4.5), weak test baseline (§4.6), zero-new-dependency feasibility, strangler/golden-master/shadow patterns.
- MEDIUM: exact Java 22 / Spring Boot 3.2.5 certification for Drools and Camunda DMN (not on the recommended path).
- MEDIUM-HIGH: Camunda licensing split (C7 Apache-2.0 vs C8 paid — confirm artifact if ever chosen).

**Open questions:**
1. Preserve or correct the `+12.34` and the two dead branches? (product decision)
2. Canonical code set for V11 — reconcile DB `procedures` codes (`XR-101`...) with engine codes (`99201`...) (config-schema findings)?
3. Is any runtime rule evolvability genuinely required (favors DB tables over compiled constants; pushes toward DMN only if non-developer editing is needed)?
4. Should `legacy_tax_cents=183` (a fixed magic constant) be revisited during migration?

---

## 9. Appendices

### A. Source list
Codebase: `legacy/BillingRulesEngine.java`, `billing/InvoiceService.java`, `billing/BillingCalculator.java`, `billing/model/InvoiceItem.java`, `medbackend/web/BillingController.java`, `medbackend/graphql/ClinicQueryResolver.java`, `medbackend/bootstrap/DataBootstrapRunner.java`, `BillingRulesEngineTest.java`, `InvoiceServiceTest.java`. Config: `backend/pom.xml`, `legacy-context.xml`, `scripts/BillingAdjustment.groovy`, `application.yaml`, `application-demo.yaml`, `CacheConfig.java`, Flyway `V1__`–`V10__` (esp. `V2__core_domain.sql`). Docs: `vision.md`, `roadmap.md`, `tech-stack.md`, `architecture.md`, 9 standards files. External: martinfowler.com (Strangler Fig), Feathers/characterization tests, Zalando parallel-run, InfoQ/Waylay (rule-engine fit), OWASP/CVE-2022-22963 (SpEL RCE), Drools/Easy Rules/Camunda vendor docs.

### B. Gaps and uncertainties
See §8 and `analysis/synthesis.md` (Gaps and Uncertainties). Key: third-party Java 22 certification (MEDIUM), Camunda 8 licensing (MEDIUM-HIGH), code-set reconciliation (HIGH it's needed).

### C. Methodology details / raw data
Full reasoning log and per-finding triangulation in `analysis/synthesis.md`. Raw findings in `analysis/findings/` (codebase-*, config-*, docs-*, external-*). Plan/brief in `planning/`.
