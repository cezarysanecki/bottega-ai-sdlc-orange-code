# Codebase Findings: Callers, write path, and the Groovy legacy script

## Who calls the engine

Direct caller of `BillingRulesEngine.calculateCharge`: ONLY `InvoiceService.generateInvoice` — `backend/src/main/java/com/clinictraining/billing/InvoiceService.java:72-75`. Confidence: High (grep of `src/main` shows no other `calculateCharge` references outside the engine's own file).

`generateInvoice` callers (the public API surface that ultimately drives pricing):
- REST: `BillingController.generate` POST `/api/invoices/generate` — `medbackend/web/BillingController.java:80-85` (calls `:83`)
- GraphQL: `ClinicQueryResolver.generateInvoice` — `medbackend/graphql/ClinicQueryResolver.java:146-147`
- Bootstrap/demo: `DataBootstrapRunner` — `medbackend/bootstrap/DataBootstrapRunner.java:152`

`EncounterService` does NOT call the engine. It only creates encounters and attaches procedures (`EncounterService.java:42-87`); pricing happens later in `InvoiceService`. Confidence: High.

`BillingCalculator` is a parallel, unused-in-anger estimator (see codebase-billing-rules-engine.md). It does NOT call the engine. Confidence: High.

## The Invoice / InvoiceItem write

In `InvoiceService.generateInvoice` (`:42-91`):
- New `Invoice`: invoiceNumber `INV-<uuid8>`, status `OPEN`, issuedAt now, dueDate +30d — `:53-60`
- Loop over `encounter.getProcedures()` — `:65`
  - Per `EncounterProcedure`, build `InvoiceItem` with code/description/quantity — `:66-69`
  - Unit amount: `encounterProcedure.getOverrideCost()` if set, ELSE `billingRulesEngine.calculateCharge(code, context)` — `:70-76` (override bypasses the engine entirely — a natural seam)
  - `item.setUnitAmount(unit)` `:77`; `item.setLegacyTaxCents(183)` HARD-CODED `:78`
  - `invoice.addItem(item)` `:79`; running `total += unit * quantity` `:80`
- `invoice.setTotalAmount(total)` `:83`; `setBalanceCents(total*100)` `:84`
- `invoiceRepository.save(invoice)` inside try/finally with Micrometer timer `billing_service_duration` `:86-90`

`InvoiceItem` persisted columns: `line_item_code`, `description`, `quantity`, `unit_amount`, `legacy_tax_cents` — `billing/model/InvoiceItem.java:26-39`. The per-line engine output lands in `unit_amount`; the engine's internal tax is NOT separately stored (the `legacy_tax_cents=183` is a fixed magic constant unrelated to engine tax). Confidence: High.

## 4. applyLegacyScript bean resolution + fallback

`applyLegacyScript` — `BillingRulesEngine.java:464-481`:
- `applicationContext.getBean("legacyBillingAdjuster")` — `:466`
- If non-null, dynamically invokes `adjust(amount, procedureCode, context)` via `InvokerHelper.invokeMethod(...)` with THREE args — `:468`
- Coerces BigDecimal/Number result `:469-473`
- Any exception is swallowed at DEBUG `:476-478`
- FALLBACK (the magic constant): `return amount.add(new BigDecimal("12.34"))` — `:480`

### Bean wiring reality (critical migration finding)
The `legacyBillingAdjuster` bean is declared in `backend/src/main/resources/legacy-context.xml:6-9` (`ResourceScriptFactoryBean` -> `classpath:scripts/BillingAdjustment.groovy`). BUT a repo-wide grep finds NO `@ImportResource`, no `<import>`, and no `@Configuration` loading this XML (`src/main` has zero `ImportResource` matches). Therefore the bean is NEVER registered in the Spring context. Confidence: High.

Consequence: `getBean("legacyBillingAdjuster")` throws `NoSuchBeanDefinitionException` every call, is caught at `:476`, and the `+12.34` fallback ALWAYS fires in production. The Groovy script is dead. Confidence: High.

### Additional signature mismatch
Even if the XML were imported, the engine calls `adjust(amount, procedureCode, context)` (3 args, `:468`) but `BillingAdjustment.groovy:4` defines `adjust(BigDecimal amount)` (1 arg). The dynamic dispatch would throw `MissingMethodException`, again caught -> `+12.34` fallback. So the script path is doubly broken. Confidence: High (read both files).

Migration implication: the only observable contribution of the entire Groovy/script subsystem is a flat `+12.34` per line item. A replacement can drop the scripting engine and the `org.codehaus.groovy` / `spring-context` scripting dependency, replacing it with a constant (or, better, deleting it if the constant is itself a bug to be removed via a deliberate decision).
