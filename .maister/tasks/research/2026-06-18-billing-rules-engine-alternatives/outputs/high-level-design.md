# High-Level Design: ChargeCalculator — DB-Driven Billing Rules Replacement

## Design Overview

The legacy `BillingRulesEngine` bakes all pricing rules into Java bytecode (four `static {}` maps plus inline magic multipliers) so every price change is a code change + redeploy, and its only "extension point" — a Groovy script hook — is **dead code** whose sole observable effect is a flat `+12.34` per line item (`BillingRulesEngine.java:464-481`). This blocks the roadmap goal of testable, auditable, no-recompile billing logic (`roadmap.md:19`). The migration matters now because billing is financially sensitive, untested (no golden master exists), and the engine sits behind a single clean seam, making a low-risk replacement tractable.

The chosen approach introduces a **plain typed-Java `ChargeCalculator` strategy interface** at the one production call site (`InvoiceService.java:72`), with **two implementations behind it**: `LegacyChargeCalculator` (the wrapped existing engine) and a new `DataDrivenChargeCalculator` that reads pricing/discount/surcharge/tax rules from a **new append-only Flyway `V11__billing_rules.sql` table set** (seeded data, Caffeine-cached). The architectural style is a **Strategy pattern** swapped via a **strangler-fig migration**: characterize → seam → strangle into typed Java + DB → shadow/parallel-run → flip and delete. Behavior is preserved **1:1** (golden-master / characterization), including the `+12.34` quirk and `legacy_tax_cents=183`, and scope is limited to the **production path only** — the 5 of 24 `PricingContext` fields actually populated. **No new third-party dependency** is added; everything (JPA, Flyway, Caffeine, MapStruct, Testcontainers) is already on the classpath.

**Key decisions:**
- **Plain Java strategy over a rule engine** (Drools/Camunda/SpEL) because the pipeline is linear and the minimal-implementation standard plus zero-dependency goal favor own code (ADR-001).
- **Rules data lives in a DB table via append-only `V11__`**, recovering genuine no-recompile *value* changes with a real audit trail (ADR-002).
- **Behavior preserved 1:1 including the `+12.34` quirk and the two dead branches**, captured by golden-master tests so any correction is a deliberate post-migration business decision (ADR-003).
- **Production-path-only scope** — reproduce the 5 populated `PricingContext` fields; the ~19 unused fields and unreachable branches are dead code to delete, not reproduce (ADR-004).
- **Strangler-fig migration with golden-master + shadow-run**, so charges cannot silently change and every stage is reversible (ADR-005).

## Architecture

### Architecture Style

Strategy pattern (single interface, multiple implementations) introduced via strangler-fig migration. The new implementation is a thin, layered `@Service` reading from a repository over a Flyway-managed table, fronted by the existing Caffeine cache — fully consistent with the `billing` package's controller→service→repository conventions.

### System Context (C4 Level 1)

```
                          POST /api/invoices/generate
   [Clinician / Billing user] ───────────────────────────┐
                                                          v
   [GraphQL client] ── mutation generateInvoice ──> [Healthcare Platform: Billing]
                                                          │
   [DataBootstrapRunner (startup seed)] ─────────────────┘
                                                          │
                                                          │ JDBC (read pricing rules,
                                                          │       read procedure base cost,
                                                          v       write invoice + items)
                                                   [PostgreSQL]
```

External integrations (insurance eligibility REST, telehealth SOAP, PDF export) are NOT in the pricing path and are unaffected. The public API surface (REST endpoint, GraphQL mutation, response shape) does **not** change.

### Container / Component Overview (C4 Level 2)

```
 ┌───────────────────────────── Billing module (com.clinictraining.billing) ──────────────────────────┐
 │                                                                                                     │
 │   BillingController.generate (POST /api/invoices/generate)                                          │
 │   ClinicQueryResolver.generateInvoice (GraphQL)                                                     │
 │                          │                                                                          │
 │                          v                                                                          │
 │   ┌──────────────────────────────────┐    builds     ┌─────────────────────────────────┐          │
 │   │ InvoiceService.generateInvoice    │ ────────────> │ PricingContext (boundary DTO)    │          │
 │   │   (the single strangler seam)     │               │  5 prod fields: serviceDateTime, │          │
 │   │   InvoiceService.java:72          │               │  patientAge, state, selfPay,     │          │
 │   └───────────────┬───────────────────┘               │  contractedInsurance             │          │
 │                   │ calculateCharge(code, ctx)         └─────────────────────────────────┘          │
 │                   v                                                                                  │
 │            ┌──────────────────────────┐                                                             │
 │            │ «interface»              │   selected by profile / feature flag (router)               │
 │            │ ChargeCalculator         │                                                             │
 │            └──────────┬───────────────┘                                                             │
 │           ┌───────────┴───────────────────────────┐                                                │
 │           v                                        v                                                │
 │  ┌─────────────────────────┐          ┌────────────────────────────────────┐                      │
 │  │ LegacyChargeCalculator   │          │ DataDrivenChargeCalculator         │                      │
 │  │ (wraps existing engine)  │          │ @Service, constructor-injected     │                      │
 │  │ DELETE after flip        │          │ pipeline in typed Java             │                      │
 │  └───────────┬─────────────┘          └──────────────────┬─────────────────┘                      │
 │              │                                            │ @Cacheable (Caffeine)                  │
 │              │ findByProcedureCode                        v                                        │
 │              v                                  ┌─────────────────────────┐                        │
 │     ┌──────────────────┐                        │ BillingRuleRepository    │                        │
 │     │ ProcedureRepository (base cost)            │ (extends JpaRepository) │                        │
 │     └──────────────────┘                        └──────────────┬──────────┘                        │
 │                                                                 │                                  │
 └─────────────────────────────────────────────────────────────────┼──────────────────────────────────┘
                                                                    v
                                          V11__billing_rules.sql tables (+ seed)
                                          billing_pricing / procedure_family /
                                          discount_rule / surcharge_rule / tax_rate
```

During the shadow phase a small **router** (hosted at the `getOverrideCost` short-circuit, `InvoiceService.java:70-76`, or a dedicated `ShadowChargeCalculator` wrapper) invokes both implementations, returns the legacy value, and logs deltas.

## Key Components

| Component | Purpose | Responsibilities | Key Interfaces | Dependencies |
|-----------|---------|------------------|----------------|--------------|
| `ChargeCalculator` (interface) | Stable seam decoupling `InvoiceService` from any pricing implementation | • Declare `BigDecimal calculateCharge(String procedureCode, PricingContext ctx)` | Called by `InvoiceService.generateInvoice` | `PricingContext` |
| `PricingContext` (boundary DTO) | Stable, narrow input contract for pricing | • Carry the 5 production fields (serviceDateTime, patientAge, state, selfPay, contractedInsurance) | Built by `InvoiceService.buildPricingContext`; consumed by calculators | none (plain record/POJO) |
| `LegacyChargeCalculator` | Preserve current behavior unchanged during migration; baseline for shadow comparison | • Delegate to existing engine logic incl. `+12.34` | implements `ChargeCalculator` | existing engine code, `ProcedureRepository`. **Deleted at flip** |
| `DataDrivenChargeCalculator` | New typed-Java pipeline producing charges from DB rules | • Resolve base cost • apply discounts/surcharges/tax in legacy order • HALF_UP round • add `+12.34` (until corrected) | implements `ChargeCalculator`; `@Service`, constructor injection | `BillingRuleRepository`, `ProcedureRepository`, Caffeine cache |
| `BillingRule*` entities + `BillingRuleRepository` | Data-driven, audited rule storage | • Map V11 tables to JPA entities (snake_case, `Long` IDENTITY + business code, indexed FK to `procedures`) • parameterized lookups | `extends JpaRepository`; `@Cacheable` reads | V11 schema, Caffeine |
| Shadow router | Parallel-run both impls and detect drift | • Run legacy + new • return legacy • log/meter deltas | wraps `ChargeCalculator` or lives at `getOverrideCost` seam | both calculators, `MeterRegistry`/logger. **Removed at flip** |
| Profile / feature flag selector | Choose active calculator without code change | • Bind `@Primary`/conditional bean by profile or flag | Spring config | Spring profiles |

## Data Flow

```
generateInvoice(encounterCode)
   └─ buildPricingContext(encounter, appointment)         → 5-field PricingContext
   └─ for each EncounterProcedure:
        ├─ if overrideCost present → use it (bypasses calculator, unchanged)
        └─ else ChargeCalculator.calculateCharge(code, ctx):
             resolveBaseCharge (DB: procedures.default_cost OR billing_pricing)
             → applyDiscounts (selfPay / contractedInsurance / senior-by-age)
             → applySurcharges (date-derived: after-hours / weekend / holiday)
             → applyTax (state-based rate)
             → roundToNearestCent (HALF_UP)
             → add 12.34   (legacy quirk, preserved until ADR-003 reversal)
        └─ InvoiceItem.unit_amount = charge; legacy_tax_cents = 183 (unchanged constant)
   └─ total = Σ(unit × quantity); balance_cents = total × 100
   └─ invoiceRepository.save(invoice)
```

Rule data enters once via the V11 seed (`src/main/resources/seed/`) and Flyway migration; reads are Caffeine-cached. No runtime write path to rules — value changes ship as new seed rows / future `V{N+1}__` migrations, giving a versioned audit trail.

## Integration Points

| Integration | Direction | Impact |
|-------------|-----------|--------|
| `InvoiceService.generateInvoice` (`:72`) | internal seam | Depends on `ChargeCalculator` interface instead of concrete engine. Constructor injection already in place. |
| REST `BillingController.generate` POST `/api/invoices/generate` | inbound | **No external change** — same request/response. |
| GraphQL `ClinicQueryResolver.generateInvoice` | inbound | **No external change** — same schema/result; no codegen impact. |
| `DataBootstrapRunner` | startup | Continues to drive pricing through the same call site; no change. |
| `ProcedureRepository.findByProcedureCode` | DB read | Reused for base-cost lookup; reconciled with V11 codes. |
| New `BillingRuleRepository` over V11 tables | DB read | New, parameterized, Caffeine-cached. |
| `InvoiceItem.unit_amount` / `legacy_tax_cents=183` | DB write | Output shape unchanged; `183` preserved as-is (open question for later). |

## Proposed V11 Rules Schema

Append-only `V11__billing_rules.sql`, `ddl-auto: none`, FK to `procedures(procedure_code)`. Sized to drive the 5-field production path; the wider unused dimensions are intentionally omitted. **Code-set reconciliation** (engine codes `99201/XR-CHEST` vs DB `XR-101/TEL-200`) is resolved by keying rules on `procedure_code` matching the `procedures` table and seeding a mapping where engine codes differ.

```sql
-- Base price overrides / source of truth for per-procedure pricing
CREATE TABLE billing_pricing (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    pricing_code    VARCHAR(40) NOT NULL UNIQUE,              -- business code
    procedure_code  VARCHAR(24) NOT NULL REFERENCES procedures(procedure_code),
    base_amount     NUMERIC(10,2) NOT NULL,
    active          BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_billing_pricing_procedure_code ON billing_pricing(procedure_code);

-- Optional family classification (reproduced only where it affects the prod path)
CREATE TABLE procedure_family (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    procedure_code  VARCHAR(24) NOT NULL REFERENCES procedures(procedure_code),
    family_code     VARCHAR(40) NOT NULL,
    UNIQUE (procedure_code)
);

-- Discount multipliers (SELF_PAY, INSURANCE_CONTRACTED, SENIOR, ...)
CREATE TABLE discount_rule (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    discount_code   VARCHAR(40) NOT NULL UNIQUE,
    multiplier      NUMERIC(5,4) NOT NULL,                    -- e.g. SELF_PAY 0.9500
    active          BOOLEAN NOT NULL DEFAULT TRUE
);

-- Surcharge multipliers (AFTER_HOURS, WEEKEND, HOLIDAY, ...)
CREATE TABLE surcharge_rule (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    surcharge_code  VARCHAR(40) NOT NULL UNIQUE,
    multiplier      NUMERIC(5,4) NOT NULL,                    -- e.g. WEEKEND 1.3500
    active          BOOLEAN NOT NULL DEFAULT TRUE
);

-- State-based tax rates
CREATE TABLE tax_rate (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    state_code      VARCHAR(8) NOT NULL UNIQUE,
    rate            NUMERIC(6,5) NOT NULL DEFAULT 0,
    active          BOOLEAN NOT NULL DEFAULT TRUE
);

-- Optional: holiday calendar feeding date-derived surcharges (avoids hardcoded holidays)
CREATE TABLE billing_holiday (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    holiday_date    DATE NOT NULL UNIQUE,
    label           VARCHAR(80)
);
```

Seed values are taken **verbatim** from the legacy `static {}` maps (`BillingRulesEngine.java:34-98`) so the data-driven calculator reproduces current charges exactly. Discount/surcharge values: `SELF_PAY 0.95`, `INSURANCE_CONTRACTED 0.80`, `SENIOR 0.90`; `AFTER_HOURS 1.25`, `WEEKEND 1.35`, `HOLIDAY 1.50` (others seeded but unreached in production).

## Migration Sequence (Strangler-Fig)

| Stage | Action | Reversibility | Verification |
|-------|--------|---------------|--------------|
| 1. Characterize | Build golden-master / characterization suite pinning current `(PricingContext)→charge` across realistic inputs; explicitly capture `+12.34`, `legacy_tax_cents=183`, and the two dead branches (LAB panelSize≥10, telehealth duration>60). | Pure test addition; trivially revertible. | `./mvnw verify`; suite must pass against the unchanged engine first. |
| 2. Extract seam | Introduce `ChargeCalculator` interface; existing engine becomes `LegacyChargeCalculator implements ChargeCalculator`; `InvoiceService` depends on the interface. No behavior change. | Revert one interface extraction; single call site. | Golden master unchanged; existing tests green. |
| 3. Strangle to DB | Add `V11__billing_rules.sql` + seed + JPA entities/repository; build `DataDrivenChargeCalculator`; reconcile code sets; `@Cacheable` reads. Legacy still `@Primary`. | New code is inert until selected; migration is append-only (no V-file edits). | Golden master run against `DataDrivenChargeCalculator` must match legacy 1:1; new `AbstractIntegrationTest` on Testcontainers. |
| 4. Shadow / parallel-run | Router runs both, returns legacy, logs/meters deltas over real traffic until deltas are zero. | Toggle off the router; legacy untouched. | Delta meter == 0 across observed traffic. |
| 5. Flip + delete | Switch active calculator via profile/feature flag, then delete `LegacyChargeCalculator`, `legacy-context.xml`, `BillingAdjustment.groovy`, `applyLegacyScript`, the Groovy dependency, the `ApplicationContext` reflection, and the ~19 dead `PricingContext` fields/unreachable branches. | Flag flip is instant rollback before deletion; deletion is a separate, reviewed commit. | Golden master green on new impl; `./mvnw verify`; coverage ≥70%. |

**Golden-master + shadow-run verification strategy:** Stage 1 locks behavior before any change; Stage 3 re-runs the *same* suite against the new implementation (must match 1:1); Stage 4 validates against real production inputs that the suite's input space did not anticipate. Only after zero deltas does Stage 5 flip and delete. This makes silent charge drift structurally impossible.

## Concrete Examples (Specification by Example)

**Example 1 — Self-pay weekday office visit (happy path, parity).**
Given a self-pay patient (no insurance plan), procedure `99201` (or its reconciled DB code), service on a weekday daytime, state with a configured tax rate; When `generateInvoice` runs through `DataDrivenChargeCalculator`; Then the computed `unit_amount` equals the legacy engine's value to the cent (base → SELF_PAY 0.95 discount → tax → HALF_UP round → `+12.34`), and the golden-master assertion passes.

**Example 2 — Insured senior, weekend service (multi-rule, parity incl. quirk).**
Given an insured patient (contracted insurance), age ≥ senior threshold, service on a Saturday; When the new calculator runs; Then SENIOR 0.90 / INSURANCE_CONTRACTED 0.80 discount and WEEKEND 1.35 surcharge are applied from `discount_rule`/`surcharge_rule` rows in the legacy order, tax applied, rounded, and `+12.34` added — matching legacy output exactly.

**Example 3 — Shadow-run delta detection (safety).**
Given Stage 4 with both calculators active behind the router; When an encounter is priced and the two implementations disagree by any amount; Then the legacy value is returned to the user, a delta is logged/metered with the procedure code and inputs, and the flip (Stage 5) is blocked until the delta meter reaches zero.

## Success Criteria

- The characterization/golden-master suite passes against the legacy engine before any change and against `DataDrivenChargeCalculator` after, with **zero charge differences** across the input matrix.
- Shadow-run delta meter is **0** over observed production traffic before the flip.
- A pricing **value** change can be made by editing seed/migration data with **no Java recompile of pipeline logic**.
- Public API surface (REST endpoint, GraphQL mutation, response shape) is **unchanged**; no frontend or GraphQL codegen change required.
- Backend test coverage for the billing pricing path reaches **≥70%**; `./mvnw verify` is green.
- After flip, the Groovy/XML/reflection subsystem and the ~19 dead `PricingContext` fields are **deleted** with no behavioral change.

## Out of Scope

- **Correcting the latent bugs** (`+12.34`, LAB panelSize≥10, telehealth duration>60, `legacy_tax_cents=183`) — preserved 1:1 now; correction is a separate, explicit post-migration business decision (research open questions 1 & 4).
- **Reproducing the ~19 unused `PricingContext` fields** and unreachable `applyAdjustments` branches — these are dead code to delete, not migrate.
- **Adopting any third-party rule engine** (Camunda 7 DMN remains a documented future fallback only if rules become complex or need non-developer editing).
- **Changing business pricing values** or external integrations (insurance eligibility, telehealth SOAP, PDF export).
- **Runtime/admin UI editing of rules** — value changes ship as versioned migrations/seed data; no write API.
- **Frontend changes** beyond confirming the unchanged API surface.

## Open Questions / Risks

1. **Preserve vs. correct the `+12.34` and dead branches** — product decision; characterization captures them so the choice is deliberate (research §7, open question 1).
2. **Code-set reconciliation** — engine codes (`99201`, `XR-CHEST`) vs DB `procedures` codes (`XR-101`, `TEL-200`, `GEN-001`); V11 must key on/ map to the canonical `procedures` set (research open question 2, HIGH it's needed).
3. **`legacy_tax_cents=183`** — fixed magic constant on `InvoiceItem`; revisit during or after migration (open question 4).
4. **Characterization input coverage** — the suite must span the realistic 5-field space; shadow-run is the backstop for inputs the suite misses (mitigated by Stage 4).
5. **Senior threshold / holiday calendar** — exact age cutoff and US holiday list are currently hardcoded; must be reproduced precisely (seed `discount_rule` SENIOR + `billing_holiday`) to preserve parity.
