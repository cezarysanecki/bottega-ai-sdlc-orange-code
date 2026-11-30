# Codebase Findings: PricingContext shape and construction

## PricingContext shape (23 fields)

Defined as a static nested class: `BillingRulesEngine.PricingContext` — `backend/src/main/java/com/clinictraining/legacy/BillingRulesEngine.java:518-615`. Confidence: High (direct read; count = 23 fields).

Fields (`:519-542`) with the accessor naming quirks the engine relies on:

| # | Field | Type | Accessor used by engine | Consumed at |
|---|-------|------|------------------------|-------------|
| 1 | firstVisit | Boolean | `isFirstVisit()` | :175 |
| 2 | complexityLevel | String | `getComplexityLevel()` | :178,204 |
| 3 | timeSinceLastVisit | Integer | `getTimeSinceLastVisit()` | :196 |
| 4 | portable | Boolean | `isPortable()` | :222 |
| 5 | withContrast | Boolean | `isWithContrast()` | :225 |
| 6 | numberOfViews | Integer | `getNumberOfViews()` | :228 |
| 7 | statOrder | Boolean | `isStatOrder()` | :237,243,399 |
| 8 | fastingRequired | Boolean | `isFastingRequired()` | :246 |
| 9 | fastingCompleted | Boolean | `isFastingCompleted()` | :246 |
| 10 | labPanelSize | Integer | `getLabPanelSize()` | :249,345 |
| 11 | telehealthPlatform | String | `getTelehealthPlatform()` | :260 |
| 12 | duration | Integer | `getDuration()` | :272 |
| 13 | sedation | Boolean | `requiresSedation()` | :285 |
| 14 | assistant | Boolean | `requiresAssistant()` | :288 |
| 15 | anesthesiaType | String | `getAnesthesiaType()` | :291 |
| 16 | patientAge | Integer | `getPatientAge()` | :316 |
| 17 | employeeDependent | Boolean | `isEmployeeDependent()` | :323 |
| 18 | selfPay | Boolean | `isSelfPay()` | :330 |
| 19 | contractedInsurance | Boolean | `hasContractedInsurance()` | :337 |
| 20 | customDiscountPercent | BigDecimal | `getCustomDiscountPercent()` | :352 |
| 21 | serviceDateTime | ZonedDateTime | `getServiceDateTime()` | :365 |
| 22 | urgent | Boolean | `isUrgent()` | :392 |
| 23 | state | String | `getState()` | :428 |
| 24 | taxExempt | Boolean | `isTaxExempt()` | :456 |

Note: there are actually 24 fields/accessors (`taxExempt` included). The "~23" estimate in the research question is close; corrected count is 24. Non-standard accessor names (`requiresSedation`, `requiresAssistant`, `hasContractedInsurance`, `isFirstVisit` for non-`get` boxed booleans) mean any DTO/MapStruct extraction must preserve them or the Groovy call still works (Groovy resolves by method name dynamically). Confidence: High.

## How/where PricingContext is built

Only one builder in production: `InvoiceService.buildPricingContext(Encounter, Appointment)` — `backend/src/main/java/com/clinictraining/billing/InvoiceService.java:93-113`. Confidence: High.

Fields it actually populates (only 5 of 24):
- `serviceDateTime` <- `encounter.getEncounterTime()` — `:96`
- `patientAge` <- `calculateAge(patient.getDateOfBirth())` — `:99` (helper `:115-120`)
- `state` <- `patient.getAddress().getState()` — `:103`
- `selfPay` <- patient has NO insurance plan — `:106-107`
- `contractedInsurance` <- patient HAS insurance plan — `:109-110`

### Major finding (migration scope reducer)
The other ~19 PricingContext fields (firstVisit, complexity, all radiology/lab/telehealth/procedure modifiers, surcharge flags except date-derived ones, customDiscount, taxExempt, urgent, statOrder) are NEVER set in production. They are left null, so almost all of the rich `applyAdjustments` logic is effectively unreachable through `generateInvoice`. In production the engine reduces to: base charge -> (no adjustments) -> selfPay/insurance/senior discounts -> date-derived surcharges -> tax -> round -> +12.34. Confidence: High (single production builder, all other setters only used in tests). This dramatically narrows what behavior a replacement must actually reproduce.
