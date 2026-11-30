# Research Sources

Source inventory for "Modern alternatives to the legacy BillingRulesEngine and how to migrate."
All codebase paths verified to exist during planning. Findings filename prefixes map to the
Gathering Strategy categories in `research-plan.md`.

## Codebase Sources (prefix: `codebase-`)

### Key Files
- `backend/src/main/java/com/clinictraining/legacy/BillingRulesEngine.java` — the legacy engine (`@Component`, ~616 lines). Public entry: `calculateCharge(String procedureCode, PricingContext context)` (line ~106); pipeline `resolveBaseCharge → applyAdjustments → applyDiscounts → applySurcharges → applyTax → round → applyLegacyScript`; hardcoded `static {}` tables (pricing/families/discounts/surcharges); `PricingContext` inner class (~23 fields, line ~518); `applyLegacyScript` Groovy hook.
- `backend/src/main/java/com/clinictraining/billing/InvoiceService.java` — **the single production caller**. Imports `BillingRulesEngine` + `BillingRulesEngine.PricingContext` (lines 10-11); injects engine (line 29, ctor line 34); builds context via `buildPricingContext(encounter, appointment)` (line 93) and invokes `billingRulesEngine.calculateCharge(...)` (line 72). The strangler seam.
- `backend/src/main/java/com/clinictraining/billing/BillingCalculator.java` — secondary billing computation; check relationship to the engine.
- `backend/src/main/java/com/clinictraining/billing/EncounterService.java` — upstream of invoice generation.

### Billing Domain Model
- `backend/src/main/java/com/clinictraining/billing/model/Encounter.java`
- `backend/src/main/java/com/clinictraining/billing/model/EncounterProcedure.java`
- `backend/src/main/java/com/clinictraining/billing/model/EncounterProcedureId.java`
- `backend/src/main/java/com/clinictraining/billing/model/Invoice.java`
- `backend/src/main/java/com/clinictraining/billing/model/InvoiceItem.java`
- `backend/src/main/java/com/clinictraining/billing/model/Procedure.java`
- `backend/src/main/java/com/clinictraining/billing/model/Payment.java`

### Repositories
- `backend/src/main/java/com/clinictraining/billing/repository/ProcedureRepository.java` — injected into the engine ctor (line ~100).
- `backend/src/main/java/com/clinictraining/billing/repository/InvoiceRepository.java`
- `backend/src/main/java/com/clinictraining/billing/repository/EncounterRepository.java`
- `backend/src/main/java/com/clinictraining/billing/repository/PaymentRepository.java`

### Tests (characterization baseline)
- `backend/src/test/java/com/clinictraining/legacy/BillingRulesEngineTest.java` — pins engine behavior directly.
- `backend/src/test/java/com/clinictraining/billing/InvoiceServiceTest.java` — pins behavior through the caller.
- `backend/src/test/java/com/clinictraining/integration/builders/InvoiceTestBuilder.java` — fluent builder (`*TestBuilder` convention) for test data.

### Discovery Patterns
- `grep -rn "BillingRulesEngine" backend/src` — enumerate all references (4 files confirmed).
- `grep -rn "legacyBillingAdjuster\|BillingAdjustment\|applyLegacyScript" backend/src` — Groovy-hook coupling (3 files confirmed).

## Configuration Sources (prefix: `config-`)

- `backend/pom.xml` — dependency inventory. Groovy declared at lines ~100-103 (`org.codehaus.groovy:groovy`, 3.0.19). Check for MapStruct, Caffeine, Flyway, Testcontainers, jjwt to know what can be reused vs. newly added.
- `backend/src/main/resources/legacy-context.xml` — wires bean `legacyBillingAdjuster` as `org.springframework.scripting.support.ResourceScriptFactoryBean` pointing at `classpath:scripts/BillingAdjustment.groovy`. Confirm where this XML is `@ImportResource`-ed.
- `backend/src/main/resources/scripts/BillingAdjustment.groovy` — defines `adjust(amount)` only; the engine invokes `adjust(amount, procedureCode, context)` → signature mismatch → hardcoded fallback `amount + 12.34`.
- `backend/src/main/resources/db/migration/` — Flyway append-only `V1__baseline` … `V10__add_appointment_code` (verified V1-V10). A data-driven approach would add `V11__`; never modify existing. Identify which migrations define procedures/pricing schema.
- `backend/src/main/resources/application.yaml` and `backend/src/main/resources/application-demo.yaml` — profiles, caching, scripting, `ddl-auto: none`, embedded-postgres (demo, port 5433); the feature-flag/toggle surface for shadow-run.
- `backend/src/main/resources/seed/` — seed data that any behavior comparison must account for.

## Documentation Sources (prefix: `docs-`)

### Project Documentation
- `.maister/docs/project/roadmap.md` — "Billing rules documentation — Document the Groovy `BillingRulesEngine` rules; evaluate migrating opaque logic to testable Java" (Medium priority). Directly motivates this research.
- `.maister/docs/project/architecture.md` — billing package boundaries; `legacy/BillingRulesEngine` driving `scripts/BillingAdjustment.groovy`.
- `.maister/docs/project/tech-stack.md` — Groovy 3.0.19 rationale; Spring Boot 3.2.5; Java 22 (no preview); PostgreSQL 14; Flyway append-only; dependency versions.
- `.maister/docs/project/vision.md` — quality-stabilization goal; billing-rules documentation as a 6-12 month aim.
- `.maister/docs/INDEX.md` — master index of standards.

### Standards
- `.maister/docs/standards/backend/project-conventions.md` — constructor injection, feature-package layering, `@Service`/`@Transactional`, `./mvnw verify` gate, Groovy scripting engine note.
- `.maister/docs/standards/backend/migrations.md` — append-only Flyway, `ddl-auto: none`, seed-data separation (constrains a data-driven rules table).
- `.maister/docs/standards/backend/models.md` — JPA entity conventions for any new pricing-rule entity.
- `.maister/docs/standards/backend/queries.md` — parameterized queries, caching of expensive queries.
- `.maister/docs/standards/global/minimal-implementation.md` and `minimal-implementation` + `coding-style.md` — build-only-what-you-need, no speculative abstraction (ranks "no new dependency" options).
- `.maister/docs/standards/global/conventions.md` — minimal dependencies, testing standards, feature flags.
- `.maister/docs/standards/testing/project-conventions.md` and `testing/test-writing.md` — >70% coverage, fluent builders, `AbstractIntegrationTest` + Testcontainers, JUnit5/Mockito (governs the characterization/shadow harness).

## External Sources (prefix: `external-`)

To be looked up by the external gatherer (WebSearch / WebFetch / context7). Candidate references:
- **Drools / KIE** — JVM rule engine + decision tables; check Spring Boot 3.2 / Java 22 compatibility, dependency weight, maintenance status.
- **Easy Rules (j-easy/easy-rules)** — lightweight POJO rule engine; maintenance status, license.
- **Expression-based rules** — Spring Expression Language (SpEL) and MVEL for data-driven rule expressions.
- **Decision tables / DMN** — Camunda DMN engine or table-driven pricing.
- **Data-driven configuration in DB/Flyway** — patterns for versioned, audited pricing/discount/surcharge tables replacing hardcoded `static {}` data.
- **Plain typed-Java refactor** — strategy pattern + DB-driven config (the "no new engine" baseline; aligns with roadmap "migrate opaque logic to testable Java").
- **Migration patterns** — strangler-fig application; parallel-run / shadow comparison; characterization (golden-master) testing for legacy calculation code.

### Lookup Strategy
- Use WebSearch for current maintenance/compatibility status and best-practice articles.
- Use context7 (`resolve-library-id` → `query-docs`) for authoritative API/version detail on candidate libraries (e.g., Drools, easy-rules, Camunda DMN, Spring SpEL).
- Cite each claim with a URL or library-doc reference.
