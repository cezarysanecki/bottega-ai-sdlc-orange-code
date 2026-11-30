# Findings: Standards Constraints on Migration Solution

Research question: "What are modern alternatives to our legacy BillingRulesEngine and how could we migrate?"

These standards constrain ANY chosen alternative. The recommendation must satisfy all of them.

## Backend project conventions

### Finding 1: Constructor injection with `private final` fields (no field injection)
**Source**: `.maister/docs/standards/backend/project-conventions.md:3-4`
**Evidence**:
> Spring beans declare collaborators as `private final` fields and receive them through a single public constructor. Avoid `@Autowired` field injection (observed 99% consistent).
**Context**: A migrated rules component implemented as Spring beans (e.g. a `BillingAdjustmentService` or strategy beans) must use constructor injection. Constrains how rule strategies/collaborators are wired.
**Confidence**: High (100%).

### Finding 2: Layered packages with role suffixes; custom queries via `@Query`/`@Param`
**Source**: `.maister/docs/standards/backend/project-conventions.md:6-7`
**Evidence**:
> Feature-package layering (`appointment`, `billing`, `patient`, `integration`, `medbackend`) with role suffixes: REST controllers `*Controller`, application services `*Service` (`@Service`, `@Transactional`), Spring Data interfaces `*Repository extends JpaRepository`. Custom queries use `@Query`/`@Param`.
**Context**: A Java migration must land in the `billing` package and follow role-suffix naming (`*Service`, `*Repository`). Application services carry `@Service` + `@Transactional`. If rules are moved to data-driven tables, repositories must extend `JpaRepository` with `@Query`/`@Param` for custom lookups.
**Confidence**: High (100%).

### Finding 3: MapStruct mandated for DTO mapping
**Source**: `.maister/docs/standards/backend/project-conventions.md:9-10`
**Evidence**:
> Object mapping uses MapStruct (1.5.5.Final) wired as a compiler annotation processor; mappers are generated at compile time, not hand-written.
**Context**: If the migrated engine exposes DTOs (e.g. adjustment request/result objects), mapping to/from entities should use MapStruct, not hand-written mappers.
**Confidence**: High (100%).

### Finding 4: Groovy scripting engine is the documented current state to replace
**Source**: `.maister/docs/standards/backend/project-conventions.md:18-19`
**Evidence**:
> ### Groovy scripting engine for billing adjustments
> Billing adjustments run on a Groovy scripting engine (`legacy/BillingRulesEngine` + `scripts/BillingAdjustment.groovy`).
**Context**: This standard documents the existing approach. A successful migration would update/remove this standard entry (per CLAUDE.md "Standards Evolution"). It confirms the current architecture the alternative replaces.
**Confidence**: High (100%).

## Minimal implementation & coding style (global)

### Finding 5: No speculative abstractions, no future stubs — biases against heavyweight rule engines
**Source**: `.maister/docs/standards/global/minimal-implementation.md:14-16`, `.maister/docs/standards/global/minimal-implementation.md:11-12`
**Evidence**:
> ### No Speculative Abstractions — Skip factories, strategies, or adapters unless there's an immediate need. (lines 14-16)
> ### No Future Stubs — Avoid empty methods, placeholder functions, or interfaces "for future extensibility". (lines 11-12)
**Context**: This is a strong constraint against adopting a heavyweight external rules engine (e.g. Drools/Kogito) or building an elaborate strategy/factory framework "for flexibility." The standard explicitly names "strategies" and "factories" as things to skip absent immediate need. The recommendation should favor the simplest alternative that solves the documented problem (opaque, untestable logic) — likely plain testable Java methods/classes — over a generic rules platform.
**Confidence**: High (100%) — directly names the abstractions a migration might over-introduce.

### Finding 6: Build only what is called; DRY; focused functions; no dead code
**Source**: `.maister/docs/standards/global/minimal-implementation.md:3-7`, `.maister/docs/standards/global/coding-style.md:12-13`, `.maister/docs/standards/global/coding-style.md:18-19`, `.maister/docs/standards/global/coding-style.md:24-25`
**Evidence**:
> ### Build What You Need — Create only methods, classes, and functions that will actually be called. (minimal:3-4)
> ### Focused Functions — Write functions that do one thing well (coding-style:12-13)
> ### No Dead Code — Remove unused imports, commented-out blocks, and orphaned functions (coding-style:18-19)
> ### DRY (Don't Repeat Yourself) — Extract repeated logic into reusable functions or modules. (coding-style:24-25)
**Context**: The migrated rules should decompose into small, focused, individually-testable functions (a core benefit of "testable Java" per roadmap.md:19). DRY supports consolidating repeated Groovy adjustment branches. After migration, the Groovy script and any `legacy/BillingRulesEngine` plumbing must be removed (no dead code).
**Confidence**: High (100%).

## Models, migrations, queries (relevant only if rules become data-driven)

### Finding 7: If rules move to DB tables, JPA entity conventions apply
**Source**: `.maister/docs/standards/backend/models.md:27-30`, `.maister/docs/standards/backend/models.md:6-16`
**Evidence**:
> Entities use `@Entity` + `@Table(name="...")` with snake_case `@Column` names, `Long` `@Id` with `GenerationType.IDENTITY`, plus a business code/UID column. Associations are `@ManyToOne(fetch = FetchType.LAZY)` with `@JoinColumn`. (lines 27-30)
> Include created and updated timestamps ... Enforce data rules at the database level (NOT NULL, UNIQUE, foreign keys) ... Index foreign key columns (lines 6-16)
**Context**: One migration alternative is moving adjustment rules into a configuration table (preserving runtime evolvability lost from Groovy). If chosen, any rule-config entity must follow these conventions: snake_case columns, `Long` IDENTITY id + business code, timestamps, DB constraints, indexed FKs.
**Confidence**: High (100%) — conditional on a data-driven alternative being selected.

### Finding 8: Schema changes are Flyway append-only; Hibernate ddl-auto none
**Source**: `.maister/docs/standards/backend/migrations.md:26-27`, `.maister/docs/project/architecture.md:55-56`, `.maister/docs/project/tech-stack.md:94`
**Evidence**:
> Schema is managed solely by Flyway (`V1__` through `V10__` ...); Hibernate `ddl-auto` is `none` in every profile. Add new `V{N+1}__description.sql` files; never modify existing migrations. Seed data lives separately in `src/main/resources/seed/`. (migrations.md:26-27)
> Flyway migrations are append-only: add `V{N+1}__description.sql`; never modify existing migrations. (tech-stack.md:94)
**Context**: A data-driven rules alternative would require a NEW `V11__` (next sequential) migration; existing V1–V10 may not be edited. Rule seed data goes in `src/main/resources/seed/`, separate from schema. Migrations should be small, focused, descriptively named (migrations.md:6-7, 18-19).
**Confidence**: High (100%).

### Finding 9: Query standards (parameterized, avoid N+1, transactions, caching)
**Source**: `.maister/docs/standards/backend/queries.md:3-4`, `.maister/docs/standards/backend/queries.md:6-7`, `.maister/docs/standards/backend/queries.md:15-16`, `.maister/docs/standards/backend/queries.md:21-22`
**Evidence**:
> Always use parameterized queries or ORM methods (lines 3-4)
> Use eager loading or joins to fetch related data in one query [avoid N+1] (lines 6-7)
> Wrap related operations in transactions (lines 15-16)
> Cache results of complex or frequent queries when appropriate (lines 21-22)
**Context**: If rule lookups hit the DB during invoice computation, they must be parameterized, avoid N+1 (fetch rules in one query), run within `@Transactional` boundaries, and may use the existing Caffeine cache (tech-stack.md:47) for hot rule sets.
**Confidence**: Medium (90%) — relevant only for data-driven alternatives.
