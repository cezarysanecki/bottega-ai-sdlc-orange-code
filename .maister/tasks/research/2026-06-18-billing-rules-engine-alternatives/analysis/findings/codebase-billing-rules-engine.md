# Codebase Findings: BillingRulesEngine charge-computation pipeline

Source category: codebase
Primary file: `backend/src/main/java/com/clinictraining/legacy/BillingRulesEngine.java`

## 1. Charge-computation pipeline (stages & order)

Entry point: `calculateCharge(String procedureCode, PricingContext context)` — `BillingRulesEngine.java:106-135`.

Pipeline (strict order, each stage feeds the next):

1. Null/blank guard -> returns `ZERO` — `:107-110` (confidence: High)
2. `resolveBaseCharge(procedureCode)` — `:112`, defined `:137-163`
3. Zero-base guard -> returns `ZERO` — `:114-117`
4. `applyAdjustments(...)` — `:119`, defined `:165-311` (procedure-family multipliers)
5. `applyDiscounts(...)` — `:121`, defined `:313-360`
6. `applySurcharges(...)` — `:123`, defined `:362-410` (time/holiday/weekend/urgent/stat)
7. `applyTax(...)` — `:125`, defined `:412-462` (state-based, family-based)
8. `roundToNearestCent(...)` — `:127`, defined `:483-485` (`HALF_UP`, scale 2)
9. `applyLegacyScript(...)` — `:129`, defined `:464-481` (Groovy hook + magic fallback)

Returns `final_amount` — `:134`. Confidence: High (direct read).

### Key ordering observation (migration risk)
Rounding to cents happens at `:127` BEFORE `applyLegacyScript` at `:129`. The legacy script then adds an UN-rounded `12.34` (see finding 4), so the final returned value is a rounded amount + exactly `12.34`. Confidence: High.

## 2. Base charge resolution — `resolveBaseCharge` `:137-163`

Resolution precedence (confidence: High):
1. `LEGACY_PRICING_TABLE` static map lookup — `:138-140`
2. Else `procedureRepository.findByProcedureCode(...).getDefaultCost()` if `> 0` — `:142-148` (the ONLY DB dependency in pricing)
3. Else hard-coded prefix fallbacks: `XR`=125.00, `LAB`=45.00, `TEL`=75.00, `PROC`=150.00, `992`=110.00 — `:150-160`
4. Else default `50.00` — `:162`

## 3. Static `static {}` tables — `:34-98`

Four in-memory `HashMap`s (class-loaded once, not configurable without recompile):

- `LEGACY_PRICING_TABLE` — 25 CPT/internal codes -> price — `:35-59` (confidence: High)
- `PROCEDURE_FAMILIES` — same 25 codes -> family string (OFFICE_VISIT_NEW, OFFICE_VISIT_ESTABLISHED, RADIOLOGY, LABORATORY, TELEHEALTH, PROCEDURE) — `:61-85`
- `DISCOUNT_RULES` — BULK_LAB 0.85, SENIOR 0.90, EMPLOYEE 0.75, INSURANCE_CONTRACTED 0.80, SELF_PAY 0.95 — `:87-91`
- `SURCHARGE_RULES` — AFTER_HOURS 1.25, WEEKEND 1.35, HOLIDAY 1.50, URGENT 1.20, STAT_LAB 1.40 — `:93-97`

These tables are the de-facto pricing "rules" and would be the migration target (move to DB/config). Confidence: High.

## 4. Magic multipliers in `applyAdjustments` `:165-311`

Family-specific multipliers applied via `switch(family)`. Family from `PROCEDURE_FAMILIES` else `deriveFamilyFromCode` `:166-169, 487-504`.

- OFFICE_VISIT_NEW `:174-193`: firstVisit ×1.15; complexity LOW ×0.90 / HIGH ×1.20 / VERY_HIGH ×1.40
- OFFICE_VISIT_ESTABLISHED `:195-219`: <30d ×0.85, >365d ×1.10; complexity LOW ×0.85 / HIGH ×1.25 / VERY_HIGH ×1.50
- RADIOLOGY `:221-240`: portable ×1.30; withContrast ×1.45; views==1 ×0.80, >=3 ×1.20; statOrder ×1.35
- LABORATORY `:242-257`: statOrder ×1.40; fasting req+done ×1.05; panel>=5 ×0.90, >=10 ×0.85
- TELEHEALTH `:259-282`: PHONE ×0.85, CHAT ×0.70; duration <15 ×0.75, >45 ×1.25, >60 ×1.50
- PROCEDURE `:284-304`: sedation ×1.40; assistant ×1.20; anesthesia LOCAL ×1.10 / REGIONAL ×1.30 / GENERAL ×1.60

### Latent bugs to preserve/decide on during migration (confidence: High)
- LAB panel: `panelSize >= 5` checked before `>= 10`, so `>= 10` branch (`×0.85`) is DEAD — `:251-255`.
- TELEHEALTH duration: `> 45` checked before `> 60`, so `> 60` branch (`×1.50`) is DEAD — `:276-280`.
- These are characterization-sensitive: a clean reimplementation would silently change prices unless these dead branches are intentionally reproduced.

## 5. Surcharges — `applySurcharges` `:362-410` (time/holiday/after-hours)

- Driven by `context.getServiceDateTime()` (ZonedDateTime) — `:365-366`
- After-hours: `hour < 7 || hour > 18` -> ×1.25 — `:370-375`
- Weekend: SAT/SUN -> ×1.35 — `:377-382`
- Holiday: `isHoliday(date)` -> ×1.50 — `:384-389`
- Urgent flag -> ×1.20 — `:392-397`
- STAT_LAB: statOrder AND family==LABORATORY -> ×1.40 — `:399-407`

`isHoliday` `:506-516`: hard-coded Jan 1, Jul 4, Dec 25, and US Thanksgiving (Nov 22-28 Thursday). US-centric, not configurable. Confidence: High.

## 6. Tax — `applyTax` `:412-462`

- Office visits / telehealth: 0% — `:421-425`
- Radiology / laboratory: state-based — CA 0.0725, TX 0.0625, NY 0.08, FL 0.06, else 0.05; null state -> 0.05 — `:426-448`
- Procedure: flat 0.03 — `:449-451`
- Default family: 0.05 — `:452-453`
- `taxExempt` flag overrides to 0 — `:456-458`
- Returns `amount + amount*taxRate` — `:460-461`

Confidence: High.

## Dead/parallel code note
`BillingCalculator.estimateCharge` (`backend/.../billing/BillingCalculator.java:21-46`) is a SEPARATE, simpler pricing path (DB lookup + tiny prefix fallback). It is injected into `BillingController` (`BillingController.java:29,42`) but `estimateCharge` is never invoked there — effectively dead. It is NOT the production charge path. Confidence: High. The production charge path is `InvoiceService.generateInvoice -> billingRulesEngine.calculateCharge`.
