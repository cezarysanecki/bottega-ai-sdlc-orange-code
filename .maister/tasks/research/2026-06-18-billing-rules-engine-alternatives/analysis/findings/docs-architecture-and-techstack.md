# Findings: Architecture & Tech-Stack Mandates

Research question: "What are modern alternatives to our legacy BillingRulesEngine and how could we migrate?"

## Finding 1: Layered, domain-driven monolith — billing logic belongs in the `billing` package
**Source**: `.maister/docs/project/architecture.md:6-9`, `.maister/docs/project/architecture.md:18-21`
**Evidence**:
> **Pattern**: Layered monolith (backend) + Single Page Application (frontend). The backend organizes code into domain-driven packages under `com.clinictraining`, each owning its model, repositories, and services. (lines 6-9)
> ### Backend — `billing` — Location: `backend/src/main/java/com/clinictraining/billing/` — Purpose: Encounters, invoices, payments, procedures, billing adjustments. — Key Files: `Encounter`, `Invoice`, `Procedure` entities; `legacy/BillingRulesEngine` driving `scripts/BillingAdjustment.groovy`. (lines 18-21)
**Context**: Any alternative must keep billing-adjustment logic inside the `billing` domain package, owning its own model/repositories/services. The chosen alternative should not leak billing rule logic into `medbackend` (cross-cutting) or other domains.
**Confidence**: High (100%).

## Finding 2: Java 22, no preview APIs — records/sealed/pattern matching encouraged
**Source**: `.maister/docs/project/tech-stack.md:8-11`
**Evidence**:
> ### Java (22) ... **Key Features Used**: Modern Java 22 features (no preview APIs); records, sealed types, pattern matching where applicable.
**Context**: A "testable Java" migration (roadmap.md:19) may leverage records (for rule/adjustment value objects), sealed types (for a closed set of adjustment kinds), and pattern matching (switch over rule types) — these are explicitly sanctioned. The hard constraint: NO preview APIs. Any alternative library/feature must be GA on Java 22.
**Confidence**: High (100%).

## Finding 3: Spring Boot 3.2.5 with Spring AOP audit and Caffeine cache available
**Source**: `.maister/docs/project/tech-stack.md:41-49`, `.maister/docs/project/architecture.md:45`, `.maister/docs/project/architecture.md:47`
**Evidence**:
> **Spring Boot (3.2.5)** ... Spring Web ... Spring GraphQL ... Spring Data JPA (Hibernate, PostgreSQL dialect) ... Spring Security (JWT) ... Spring AOP (audit aspects) ... Spring Cache (Caffeine) ... Spring Actuator (tech-stack.md:41-49)
> Caffeine caches selected query results. (architecture.md:45)
> Audit aspects (AOP) record relevant operations. (architecture.md:47)
**Context**: The migrated component can reuse existing infrastructure: Caffeine for caching computed/looked-up rules, AOP audit aspects to record billing-adjustment operations (important for a healthcare/billing audit trail). A new alternative should integrate with Spring Boot 3.2.5 (any candidate rules library must be compatible with this version).
**Confidence**: High (100%).

## Finding 4: Groovy 3.0.19 is current scripting runtime; dynamic-evolution is the documented benefit
**Source**: `.maister/docs/project/tech-stack.md:22-24`, `.maister/docs/project/tech-stack.md:88`
**Evidence**:
> ### Groovy (3.0.19) ... Dynamic scripting allows billing-adjustment rules to evolve without recompiling the application. (lines 22-24)
> **Backend**: ... Groovy 3.0.19 ... (line 88)
**Context**: The migration removes/replaces the Groovy 3.0.19 dependency. The documented benefit being given up is no-recompile rule evolution. Alternatives preserving that property without raw Groovy: (a) externalized rule config in DB/Flyway (still requires data deploy but no recompile), (b) a typed rules engine. Alternatives sacrificing it: pure compiled Java. Tech-stack confirms the dependency footprint a migration would shrink.
**Confidence**: High (100%).

## Finding 5: Dependency-injection-friendly, transactional service layer
**Source**: `.maister/docs/project/architecture.md:42-47`
**Evidence**:
> Spring controllers/resolvers authenticate the JWT, then delegate to domain services. Domain services use Spring Data JPA repositories (Hibernate) against PostgreSQL; Caffeine caches selected query results. (lines 44-45)
**Context**: The migrated billing-adjustment logic should sit behind a domain service that is invoked from the invoice/encounter flow, consistent with the controller→service→repository delegation pattern. This is the natural seam to swap the Groovy engine for a Java implementation behind the same service interface, enabling incremental migration.
**Confidence**: High (95%).

## Finding 6: Build is Maven (`./mvnw`), Java 22 compiler plugin
**Source**: `.maister/docs/project/tech-stack.md:65`
**Evidence**:
> **Backend**: Maven (`backend/pom.xml`), maven-compiler-plugin (Java 22), spring-boot-maven-plugin. Wrapper: `./mvnw`.
**Context**: Any new library dependency for an alternative is added to `backend/pom.xml`; verification uses `./mvnw verify` (also a backend convention, project-conventions.md:15-16). A candidate must publish a Maven artifact compatible with the Java 22 compiler.
**Confidence**: High (100%).
