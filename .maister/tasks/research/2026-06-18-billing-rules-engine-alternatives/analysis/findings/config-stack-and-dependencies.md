# Config Findings: Stack & Dependencies Already Available

Research question: modern alternatives to the legacy `BillingRulesEngine` and migration path.
This file documents what `backend/pom.xml` and config already provide so a candidate approach can reuse the stack instead of adding new dependencies.

## 1. Dependencies a candidate could reuse (exact versions)

Source: `backend/pom.xml`

| Capability | GroupId:ArtifactId | Version | Source (file:line) | How a rules-engine alternative could reuse it |
|---|---|---|---|---|
| Spring Boot parent / BOM | org.springframework.boot:spring-boot-starter-parent | 3.2.5 | `backend/pom.xml:6-9`, `backend/pom.xml:21` | Manages versions for cache, JPA, web; new beans/config slot in via DI |
| Java language level | java.version | 22 | `backend/pom.xml:20` | Records / switch-expressions usable for a data-driven rule model |
| Groovy (current scripting engine) | org.codehaus.groovy:groovy | 3.0.19 | `backend/pom.xml:101-105` | Already present; a candidate could keep Groovy `GroovyShell`/`GroovyScriptEngine` or drop it |
| MapStruct (compile-time mapping) | org.mapstruct:mapstruct (+ processor) | 1.5.5.Final | `backend/pom.xml:88-98`, `backend/pom.xml:180-186` | Map a future `billing_rule` JPA entity <-> DTO without hand-written code |
| Caffeine cache | com.github.ben-manes.caffeine:caffeine | managed by Boot BOM (no explicit version) | `backend/pom.xml:82-85` | Cache compiled/loaded rules so a DB-driven engine avoids per-call lookups |
| Spring cache abstraction | spring-boot-starter-cache | managed by BOM | `backend/pom.xml:58-61` | `@Cacheable` on rule resolution methods |
| Flyway (schema migrations) | org.flywaydb:flyway-core | managed by BOM | `backend/pom.xml:64-67` | Introduce a `V11__` migration for a data-driven rules table |
| PostgreSQL driver | org.postgresql:postgresql | managed by BOM (runtime) | `backend/pom.xml:68-72` | Persistence target for a rules table |
| Spring Data JPA | spring-boot-starter-data-jpa | managed by BOM | `backend/pom.xml:42-45` | `BillingRule` entity + `JpaRepository` for a data-driven engine |
| SpEL (via spring-context, transitive) | org.springframework:spring-context | via Boot 3.2.5 | (transitive of starters, `backend/pom.xml:30-61`) | SpEL is a zero-new-dependency expression alternative to Groovy |
| Embedded Postgres (demo) | io.zonky.test:embedded-postgres | 2.0.7 | `backend/pom.xml:75-79` | Demo mode still applies new migrations automatically |
| Testcontainers (integration tests) | org.testcontainers:testcontainers / postgresql / junit-jupiter | 1.19.7 | `backend/pom.xml:152-169` | Integration-test a new rules table + engine against real Postgres |
| AOP | spring-boot-starter-aop | managed by BOM | `backend/pom.xml:54-57` | Available for audit/interception of rule evaluation |

Key point: **A data-driven (JPA table + Spring Data) or SpEL-based approach needs ZERO new dependencies** — JPA, Flyway, Postgres, Caffeine, MapStruct, and Testcontainers are already on the classpath. Groovy 3.0.19 is also already present if a scripting approach is retained. Adding a third-party rules engine (Drools, Easy Rules, etc.) would be the only option that introduces a new dependency.

Confidence: High — all versions read directly from `backend/pom.xml`.

## Notable version constraints
- Boot 3.2.5 / Java 22 (`backend/pom.xml:8`, `:20`). Any candidate library must be compatible with Spring Boot 3.2.x (Jakarta namespace) and Java 22.
- Groovy is pinned to **3.0.19** (`backend/pom.xml:104`), not Groovy 4. A scripting-engine candidate must stay on the 3.x line or the pin must change.

Confidence: High.
