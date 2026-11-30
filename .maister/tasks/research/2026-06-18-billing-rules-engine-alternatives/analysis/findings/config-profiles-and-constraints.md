# Config Findings: Profiles, Caching, Constraints

## 4. Profile/config affecting billing, caching, scripting, ddl-auto

### `application.yaml` (default profile)
Source: `backend/src/main/resources/application.yaml`
- DataSource: Postgres `jdbc:postgresql://localhost:5433/meddb` user/pass `med/med` — `application.yaml:4-7`
- `spring.jpa.hibernate.ddl-auto: none` — `application.yaml:9-10` (schema is Flyway-only)
- Hibernate dialect: `PostgreSQLDialect` — `application.yaml:11-12`
- GraphiQL enabled — `application.yaml:13-15`
- Actuator exposure limited to `health, info` — `application.yaml:16-20`
- Logging `com.clinictraining: DEBUG` — `application.yaml:26-29` (this is why the swallowed legacy-script exception at `BillingRulesEngine.java:477` would still be visible at DEBUG)
- JWT secret (committed default) — `application.yaml:31-33`

### `application-demo.yaml` (demo profile)
Source: `backend/src/main/resources/application-demo.yaml`
- DataSource configured by `EmbeddedPostgresConfig` (embedded Postgres) — `application-demo.yaml:4`
- `spring.jpa.hibernate.ddl-auto: none` — `application-demo.yaml:5-7` (same constraint in demo)
- External integrations disabled / fallbacks — `application-demo.yaml:20-28`
- `demo.embedded-postgres.enabled: true` — `application-demo.yaml:41-43`

### No billing/scripting config keys exist
- Neither YAML file has any `billing.*`, `scripting.*`, or `rules.*` keys. The Groovy wiring is purely in `legacy-context.xml` (un-imported) and the engine; behavior is **not** toggled by profile. A new engine would likewise need either a config flag (to add) or unconditional wiring.

### Caching config (Caffeine)
Source: `backend/src/main/java/com/clinictraining/medbackend/config/CacheConfig.java`
- `@Configuration @EnableCaching` with a `SimpleCacheManager` of Caffeine caches — `CacheConfig.java:12-31`
- Existing caches: `providerSchedule` (30 min, max 100) — `CacheConfig.java:21-24`; `patientSchedule` (5 sec, max 2; flagged BUG) — `CacheConfig.java:25-28`
- No billing/rules cache exists yet. A data-driven engine could register a `billingRules` Caffeine cache here and `@Cacheable` the rule lookups (pattern already used at `ProviderDirectory.java:32`, `PatientQueryService.java:33`).

Confidence: High — read directly from YAML and `CacheConfig.java`.

## 5. Constraints shaping how a data-driven rules table can be introduced

1. **`ddl-auto: none` in every profile** — `application.yaml:9-10`, `application-demo.yaml:5-7`.
   - Hibernate will NOT auto-create tables. Any new `billing_rule`/pricing tables MUST be created via a Flyway migration; a new JPA `@Entity` alone will not produce a table.

2. **Append-only Flyway migrations** (team standard + observed: V1..V10 sequential, no gaps).
   - New schema must be added as `V11__<description>.sql`; existing `V1__`..`V10__` must not be edited (matches `.maister/docs/standards/backend/migrations.md` per INDEX). This is the single mechanism to introduce a rules table and seed its rows.

3. **Seed/data vs schema separation** — billing seed lives inside `V2__core_domain.sql:141-151` and (per CLAUDE.md) `src/main/resources/seed/`. A data-driven rules approach should likewise migrate rule rows via the `V11__` migration (and/or seed) rather than relying on app startup inserts.

4. **Code-set reconciliation constraint** — DB `procedures` codes (`XR-101`, `TEL-200`, `GEN-001`; `V2__core_domain.sql:147-150`) differ from the engine's hard-coded codes (`99201`, `XR-CHEST`, etc.; `BillingRulesEngine.java:35-59`). Any V11 rules table seeded from the Java maps must align on a single canonical code set or include a mapping.

5. **Boot 3.2.5 / Java 22 compatibility** — `backend/pom.xml:8,20`. A new rules library must support these; an in-process JPA/SpEL approach sidesteps this entirely.

Confidence: High for constraints 1-2 (direct YAML + migration evidence) and 4 (direct code comparison); Medium-High for 3 (mix of CLAUDE.md guidance and observed seed location).
