# Config Findings: Billing Schema & Flyway Migrations (V1..V10)

Migration directory: `backend/src/main/resources/db/migration/`
Files present: `V1__baseline.sql`, `V2__core_domain.sql`, `V3__insurance_eligibility.sql`, `V4__reminder_log.sql`, `V5__audit_tables.sql`, `V6__appointment_notes.sql`, `V7__add_timezone_support.sql`, `V8__appointment_status_history.sql`, `V9__encounter_enhancements.sql`, `V10__add_appointment_code.sql`.
Next free version for a data-driven rules table: **`V11__`**.

## 3. Billing-relevant schema a data-driven approach could target

All billing tables are created in `V2__core_domain.sql`.

### `procedures` — the natural pricing anchor
`backend/src/main/resources/db/migration/V2__core_domain.sql:82-87`:
```sql
CREATE TABLE procedures (
    id SERIAL PRIMARY KEY,
    procedure_code VARCHAR(24) NOT NULL UNIQUE,
    description VARCHAR(160),
    default_cost NUMERIC(10,2) NOT NULL
);
```
- `procedure_code` (unique) is the join key the engine uses; a `billing_rule` table could FK to `procedures(procedure_code)` or `procedures(id)`.
- `default_cost` is the only price field in the DB today — base charges.

Seed data — `V2__core_domain.sql:147-151`:
```sql
INSERT INTO procedures (procedure_code, description, default_cost) VALUES
    ('XR-101', 'X-Ray, single view', 125.00),
    ('TEL-200', 'Telehealth consultation', 75.00),
    ('GEN-001', 'General consultation', 55.00)
```
NOTE: DB seed codes (`XR-101`, `TEL-200`, `GEN-001`) do NOT match the hard-coded `LEGACY_PRICING_TABLE` codes in the engine (`99201`, `XR-CHEST`, `LAB-CBC`, etc. — `BillingRulesEngine.java:35-59`). A data-driven migration would need to reconcile these code sets.

### `encounter_procedures` — per-encounter overrides
`V2__core_domain.sql:89-95`:
```sql
CREATE TABLE encounter_procedures (
    encounter_id INTEGER NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
    procedure_id INTEGER NOT NULL REFERENCES procedures(id),
    quantity INTEGER NOT NULL DEFAULT 1,
    override_cost NUMERIC(10,2),
    PRIMARY KEY (encounter_id, procedure_id)
);
```
- `override_cost` already supports a per-line price override — a precedent for data-driven pricing.

### `invoices` / `invoice_items` / `payments` — downstream of pricing
- `invoices` — `V2__core_domain.sql:97-109` (`total_amount NUMERIC(10,2)`, `balance_cents INTEGER`; mixes decimal and cents).
- `invoice_items` — `V2__core_domain.sql:111-119` (`unit_amount NUMERIC(10,2)`, `legacy_tax_cents INTEGER`).
- `payments` — `V2__core_domain.sql:121-129` (`amount_cents INTEGER`).
- These consume engine output; a new rules engine still feeds these tables.

### What is NOT in the schema (engine logic lives in Java, not data)
The discounts, surcharges, families, tax, and per-family multipliers are all **hard-coded in Java**, not in any table:
- `LEGACY_PRICING_TABLE`, `PROCEDURE_FAMILIES`, `DISCOUNT_RULES`, `SURCHARGE_RULES` — `BillingRulesEngine.java:29-98`.
- Per-family adjustment multipliers (e.g. `1.15`, `0.90`, `1.40`) — `BillingRulesEngine.java:171-310`.

A data-driven approach would introduce tables capturing these, e.g. a `V11__billing_rules.sql` defining: pricing rows, family mapping, discount rules, surcharge rules, and per-family/condition adjustment factors. There is no existing table for any of these, so V11 is greenfield.

Confidence: High — schema and seed read directly from `V2__core_domain.sql`; absence of pricing/discount tables confirmed by grep over all migrations (only `V2` and `V9` mention billing terms; `V9` only adds encounter columns/notes, no pricing — `V9__encounter_enhancements.sql:4-11`).
