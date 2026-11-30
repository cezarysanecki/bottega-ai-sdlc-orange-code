# Codebase Findings: Test baseline (characterization) and strangler-fig seam

## 5. Existing test coverage = characterization baseline

Only TWO billing-related test files exist (grep of `src/test`): Confidence: High.

### BillingRulesEngineTest — `backend/src/test/java/com/clinictraining/legacy/BillingRulesEngineTest.java`
- Pure unit test, `@Mock ProcedureRepository`, `@Mock ApplicationContext`, `@InjectMocks` engine — `:32-39`
- Crucially `when(applicationContext.getBean(anyString())).thenReturn(null)` — `:62`, which forces the `applyLegacyScript` null path -> the `+12.34` fallback. So tests bake in the fallback behavior. Confidence: High.
- Tests are mostly WEAK assertions (`> 0`, `>= base`, `notNull`), NOT exact-value characterization:
  - `shouldCalculateBasicOfficeVisitCharge` `:65-72` — only asserts `>= 110.00`
  - `shouldCalculateLabProcedureCharge` `:74-81` — only `>= 35.00`
  - `shouldApplySeniorDiscountForPatientsOver65` `:83-91` — only `> 0` (does NOT assert the discount actually lowers price!)
  - `shouldApplyWeekendSurchargeForSaturdayService` `:93-110` — asserts weekend `>=` weekday (`>=`, not `>`)
  - `shouldApplyAfterHoursSurchargeForLateService` `:112-123` — asserts `> base`
  - `shouldApplyStateSalesTaxForLabProcedures` `:125-139` — only asserts both `> 0`, does NOT compare CA vs TX
  - `shouldHandleMultipleDiscountsAndSurcharges` `:141-155` — only `> 0`
  - `shouldUseProcedureRepositoryWhenAvailable` `:157-170` — asserts `>= 250.00`

### InvoiceServiceTest — `backend/src/test/java/com/clinictraining/billing/InvoiceServiceTest.java`
- Mocks `BillingRulesEngine` entirely (`:48-49`), so it tests invoice assembly NOT pricing math.
- `shouldGenerateInvoiceForEncounterWithSingleProcedure` `:99-124`, `...MultipleProcedures` `:126-162` — verify totals/balanceCents from stubbed charges.

### Coverage GAPS (migration risk register) — Confidence: High
1. NO exact-value (golden) characterization of `calculateCharge` output. The weak `>=`/`> 0` assertions would NOT catch a reimplementation that changes prices. A safety-net characterization suite with exact expected BigDecimals must be written BEFORE migration.
2. NO test exercises the rich `applyAdjustments` family branches (complexity, radiology, telehealth, procedure, fasting) — these are untested AND unreached in production (see codebase-pricing-context.md).
3. NO test for the two dead branches (LAB `>=10`, telehealth `>60`).
4. NO test verifies the `+12.34` fallback value explicitly (it is forced but never asserted as the delta).
5. NO test for the Groovy script success path (bean is never wired).
6. NO integration test (`AbstractIntegrationTest`) covering `generateInvoice` end-to-end against a real DB / real engine.
7. `applyDiscounts` `customDiscountPercent`, `taxExempt`, holiday surcharge, STAT_LAB surcharge — untested.

## 6. Clean strangler-fig seams

Recommended seam (strongest), in priority order:

### Seam A (primary): extract an interface at the engine boundary
- `InvoiceService` depends on the concrete `BillingRulesEngine` field — `InvoiceService.java:29,72`. Introduce a `ChargeCalculator` interface with one method `BigDecimal calculateCharge(String procedureCode, PricingContext context)` and have `InvoiceService` depend on it (constructor injection already in place `:32-40`). The existing engine becomes `LegacyChargeCalculator implements ChargeCalculator`. A new implementation (rules table in DB, Drools/expression engine, or plain strategy classes) can be swapped via Spring `@Primary`/profile/feature-flag with zero caller changes. Single call site = single seam. Confidence: High.

### Seam B (per-line override): the existing `getOverrideCost` short-circuit
- `InvoiceService.java:70-76`: if `encounterProcedure.getOverrideCost()` is non-null the engine is skipped. This is a ready-made bypass that a router/feature-flag could exploit for incremental cut-over (e.g., shadow-compute new engine, compare, fall back to legacy). Confidence: High.

### Seam C (data extraction): move the four static maps to configuration/DB
- `LEGACY_PRICING_TABLE`, `PROCEDURE_FAMILIES`, `DISCOUNT_RULES`, `SURCHARGE_RULES` (`BillingRulesEngine.java:34-98`) are the actual "rules". Externalizing these (DB tables / config) is the data half of the strangler and can proceed behind Seam A. Confidence: High.

### Seam D (drop scripting): remove `applyLegacyScript`
- Since the Groovy hook is non-functional and only contributes `+12.34` (see codebase-callers-and-writes.md), the entire `applicationContext`-based scripting dependency (`BillingRulesEngine.java:464-481`, ctor `ApplicationContext` param `:101`) can be removed in the new implementation. Confidence: High.

### Seam E (PricingContext as the contract): keep it as the DTO across the boundary
- `PricingContext` is already a plain POJO with no Spring coupling — it can serve as the stable input contract of the `ChargeCalculator` interface during migration; only `InvoiceService.buildPricingContext` (`:93-113`) constructs it. Confidence: High.
