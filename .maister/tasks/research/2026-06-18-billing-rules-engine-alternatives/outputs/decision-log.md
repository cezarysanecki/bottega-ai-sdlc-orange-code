# Decision Log: ChargeCalculator Billing Rules Replacement

MADR-format Architecture Decision Records for the high-level design in `high-level-design.md`.
References: research findings in `outputs/research-report.md`, triangulation in `analysis/synthesis.md`, and project standards under `.maister/docs/standards/`.

---

## ADR-001: Replace the legacy engine with a plain typed-Java ChargeCalculator strategy (no rule engine)

### Status
Accepted

### Context
The legacy `BillingRulesEngine` is a 616-line linear pipeline with rules baked into bytecode (`BillingRulesEngine.java:34-98`, `:171-310`). The team needs testable, auditable, evolvable pricing logic. The question was whether to adopt a third-party rule engine or write plain Java.

### Decision Drivers
- The legacy pipeline is **linear**, not a web of interdependent rules (synthesis T6; research §4.1).
- Minimal-implementation standard: "Skip factories, strategies, or adapters … and external frameworks unless there's an immediate need" (`minimal-implementation.md:14-16`; synthesis T5).
- Roadmap verbatim: "evaluate migrating opaque logic to **testable Java**" (`roadmap.md:19`).
- Zero-new-dependency goal — JPA, Flyway, Caffeine, MapStruct, Testcontainers already on classpath (synthesis T4).
- Highest testability for golden-master characterization (research §7).

### Considered Options
1. Plain Java `ChargeCalculator` strategy (research Option E).
2. Camunda 7 DMN decision tables (Option C).
3. Drools / Apache KIE (Option A).
4. SpEL / MVEL expression rules (Option D).

### Decision Outcome
Chosen: **Option 1 (plain Java strategy)**, because it adds zero dependencies, is natively Java 22 / Spring Boot 3.2.5 compatible, is the highest-testability target, and authoritative guidance holds that rule engines pay off only for complex, frequently-changing, non-developer-edited rules — not a linear pipeline.

### Consequences
**Good**
- No new dependency, license, or Java-22-certification risk (which is MEDIUM for Drools/Camunda — research §8).
- Fits existing `billing` package conventions and the JUnit 5 + Mockito idiom; easiest golden master.
- Avoids the RCE/opacity profile of SpEL/MVEL/Groovy (Option D counter-indicated; OWASP / CVE-2022-22963).

**Bad**
- If rules later become genuinely complex or need non-developer editing, plain Java is less ergonomic; Camunda 7 DMN is retained as a documented fallback.
- The team owns and maintains all pipeline code (acceptable — it already does).

---

## ADR-002: Store pricing rules as data in a new append-only Flyway V11 table set

### Status
Accepted

### Context
Pricing "rules" live in four `static {}` maps and inline magic multipliers, so every value change requires a recompile + redeploy and leaves no audit trail. The Groovy hook that was supposed to provide no-recompile evolution is dead code (`BillingRulesEngine.java:464-481`; synthesis T1). We need data-driven, audited rule values.

### Decision Drivers
- Recover the documented "no-recompile rule evolution" benefit that Groovy never delivered (`tech-stack.md:22-24`; synthesis Insight 3).
- Append-only Flyway + `ddl-auto: none` is the mandated migration model (`migrations.md` project section).
- The only existing DB pricing dependency is the procedure base-cost lookup (synthesis Relationships), so DB rule storage fits the grain.
- Caffeine cache and JPA conventions are already available infrastructure (synthesis T4).

### Considered Options
1. New `V11__billing_rules.sql` tables (pricing/family/discount/surcharge/tax) keyed on `procedure_code`, Caffeine-cached.
2. Keep rules as Java constants in the new calculator (typed but still recompile-to-change).
3. External config file (YAML/JSON) loaded at startup.

### Decision Outcome
Chosen: **Option 1 (V11 DB tables)**, because it delivers genuine data-driven value changes with a versioned audit trail (migrations + seed), honors the append-only Flyway standard, and reuses JPA + Caffeine already on the stack.

### Consequences
**Good**
- Pricing **value** changes ship as seed/migration rows with full version history — real auditability.
- Snake_case entities, `Long` IDENTITY + business code, indexed FK to `procedures` follow `models.md`; parameterized cached reads follow `queries.md`.

**Bad**
- Requires **code-set reconciliation** between engine codes (`99201`, `XR-CHEST`) and DB `procedures` codes (`XR-101`, `TEL-200`) — a known prerequisite (research open question 2).
- A DB round trip per rule lookup, mitigated by Caffeine caching.

---

## ADR-003: Preserve current behavior 1:1, including the +12.34 quirk and legacy_tax_cents=183

### Status
Accepted

### Context
The existing tests assert only `> 0` / `>= base` / `notNull` and would not catch a price change (synthesis Pattern 4). The scripting subsystem's only effect is a flat `+12.34` per line item (synthesis T1), and `InvoiceItem.legacy_tax_cents` is a fixed `183` (`InvoiceService.java`). These are almost certainly latent bugs, but billing is financially sensitive.

### Decision Drivers
- Behavior-preservation constraint — charges must not silently change (research §7).
- The quirks must be a **deliberate** decision, not an accidental side effect of reimplementation (research open question 1).
- A golden-master suite is a hard prerequisite (synthesis Insight 5).

### Considered Options
1. Preserve all current behavior exactly (incl. `+12.34`, `183`, dead branches); defer corrections as explicit post-migration business decisions.
2. Reimplement "correctly," dropping `+12.34` and the dead branches during migration.
3. Preserve some, correct others mid-migration.

### Decision Outcome
Chosen: **Option 1 (preserve 1:1)**, because it lets the migration be verified by golden-master/shadow parity, separating the *mechanical* change (where logic lives) from the *business* change (whether the quirks are correct).

### Consequences
**Good**
- Migration is provably behavior-neutral; shadow-run deltas must be zero before flip.
- Corrections become clean, reviewable follow-up decisions with their own ADRs.

**Bad**
- Known bugs persist in production until separately decided (`+12.34`, `183`, dead branches).
- The golden master must encode quirks explicitly, adding test surface.

---

## ADR-004: Scope the migration to the production path only (5 of 24 PricingContext fields)

### Status
Accepted

### Context
`PricingContext` exposes 24 fields, but the single production builder `InvoiceService.buildPricingContext` (`:93-113`) populates only 5: serviceDateTime, patientAge, state, selfPay, contractedInsurance. The other ~19 fields and large parts of `applyAdjustments` are exercised only by tests and are unreachable via `generateInvoice` (synthesis T2).

### Decision Drivers
- Minimal-implementation standard — build only what is used; treat unused code as debt (`minimal-implementation.md`).
- The production-observable behavior is far smaller than the 616-line file suggests (synthesis Insight 1).
- "Wide context, narrow usage" is a design smell to retire, not reproduce (synthesis Pattern 3).

### Considered Options
1. Reproduce only the 5 production fields; delete the ~19 unused fields and unreachable branches.
2. Faithfully reproduce all 24 fields and every branch for completeness.
3. Reproduce 5 now, keep the rest as commented/stubbed scaffolding.

### Decision Outcome
Chosen: **Option 1 (production-path-only)**, because the unused fields/branches have no production behavior to preserve and reproducing them would re-create the very smell being removed.

### Consequences
**Good**
- Smaller calculator, schema, and golden-master surface; meaningfully less code to test and maintain.
- Eliminates misleading capability and dead code in one pass.

**Bad**
- If a future feature needs one of the dropped dimensions, it must be re-added deliberately (with its own data/tests) — acceptable per "no speculative abstractions."
- The two dead branches (LAB ≥10, telehealth >60) are captured in the golden master (ADR-003) but not wired into the production calculator.

---

## ADR-005: Migrate via strangler-fig with a golden-master suite and a shadow/parallel-run

### Status
Accepted

### Context
There is exactly one production caller of `calculateCharge` — `InvoiceService.generateInvoice` (`:72`; synthesis T3) — giving a clean single seam. Billing is financial, and no safety-net tests exist. A big-bang rewrite would risk silent charge drift.

### Decision Drivers
- Single call site enables a low-blast-radius, reversible cut-over (synthesis Insight 2).
- Behavior preservation + the financial domain demand real-traffic validation before flip (research §6 Path 1; Fowler "avoid big bang").
- Each stage must be independently reversible (research §6).
- Advances the High-priority roadmap coverage goal toward 70% (synthesis Insight 5).

### Considered Options
1. Strangler-fig: characterize → seam → strangle to typed Java + DB → shadow-run → flip + delete (Path 1).
2. Characterize then big-bang reimplement behind the interface, cut over after the suite passes (Path 2).
3. Strangler-fig but model rules as Camunda 7 DMN tables (Path 3).

### Decision Outcome
Chosen: **Option 1 (strangler-fig + golden master + shadow-run)**, because it is the lowest-risk, fully reversible path: legacy stays primary until shadow deltas are zero, and only then does the flip-and-delete occur.

### Consequences
**Good**
- Silent charge drift is structurally impossible (parity gate + shadow gate).
- Every stage is a flag/route toggle or an append-only migration — instant rollback before deletion.
- Verified by `./mvnw verify` with a Testcontainers `AbstractIntegrationTest` for `generateInvoice`.

**Bad**
- More stages and a temporary parallel-run cost (two computations during shadow) vs. a big-bang rewrite.
- Requires building the golden-master suite up front before any productive change.

---

## Decision Summary

| ADR | Decision | Key driver |
|-----|----------|------------|
| ADR-001 | Plain Java `ChargeCalculator` strategy, no rule engine | Linear pipeline + minimal-implementation + zero deps |
| ADR-002 | Rules as data in append-only `V11__` Flyway tables | Recover no-recompile evolution + auditability |
| ADR-003 | Preserve behavior 1:1 (incl. `+12.34`, `183`) | Behavior preservation; corrections are deliberate later |
| ADR-004 | Production-path-only scope (5 of 24 fields) | Build only what's used; retire dead code |
| ADR-005 | Strangler-fig + golden master + shadow-run | Single seam; financial safety; reversibility |
