# Findings: Testing Standards the Migration Must Satisfy

Research question: "What are modern alternatives to our legacy BillingRulesEngine and how could we migrate?"

The roadmap's stated goal is migrating opaque logic to **testable** Java (roadmap.md:19). Testing standards therefore define the success bar for any migration. Migration verification MUST satisfy these.

## Finding 1: >70% coverage required; unit tests for business logic
**Source**: `.maister/docs/standards/testing/project-conventions.md:3-4`, `.maister/docs/project/roadmap.md:13`
**Evidence**:
> Unit tests required for business logic, integration tests for API endpoints, frontend components should have corresponding tests. Maintain coverage above 70%. (project-conventions.md:3-4)
> **Backend test coverage** — Raise from ~11 test files (98 source files) toward the 70% target (roadmap.md:13)
**Context**: Billing adjustment IS core business logic, so unit tests are mandatory. The whole point of migrating off Groovy is to make this logic unit-testable — currently the Groovy script is opaque/untested. Migrated Java rules must reach >70% coverage. This is the primary measurable benefit justifying the migration.
**Confidence**: High (100%).

## Finding 2: Unit test style — JUnit 5 + Mockito (`@ExtendWith`, `@Mock`, `@InjectMocks`, `should{Behavior}`)
**Source**: `.maister/docs/standards/testing/project-conventions.md:12-13`, `.maister/docs/standards/testing/test-writing.md:6-7`
**Evidence**:
> Unit tests use JUnit 5 (`@Test`, `@BeforeEach`) with `@ExtendWith(MockitoExtension.class)`, `@Mock` collaborators and `@InjectMocks` subject. Test names use `should{Behavior}` camelCase. (project-conventions.md:12-13)
> Use descriptive names explaining what's tested and expected (`shouldReturnErrorWhenUserNotFound`). (test-writing.md:6-7)
**Context**: Migrated billing rules should be a `@Service`/plain class testable with `@InjectMocks` and mocked collaborators. A pure-Java alternative (vs. a Groovy script) naturally fits this Mockito-based style; a heavyweight external rule engine may be harder to unit test in this idiom — a point in favor of plain Java.
**Confidence**: High (100%).

## Finding 3: Fluent test data builders in `builders/` (e.g. `InvoiceTestBuilder`)
**Source**: `.maister/docs/standards/testing/project-conventions.md:6-7`
**Evidence**:
> Reusable entity construction uses fluent builders in `builders/` packages with `a{Type}()`/`an{Type}()` static factories and `with*()` chained setters (e.g. `InvoiceTestBuilder`, `PatientTestBuilder`).
**Context**: Tests for migrated billing rules should construct `Invoice`/`Encounter`/`Procedure` fixtures via existing `*TestBuilder` patterns (the named example `InvoiceTestBuilder` is directly billing-domain). New builders for any rule-config entity should follow `a{Type}()`/`with*()`.
**Confidence**: High (100%).

## Finding 4: Integration tests extend `AbstractIntegrationTest` on a real Postgres Testcontainer
**Source**: `.maister/docs/standards/testing/project-conventions.md:9-10`, `.maister/docs/project/tech-stack.md:52`
**Evidence**:
> Integration tests extend `AbstractIntegrationTest` and run against a real PostgreSQL container via Testcontainers (1.19.7). Test profile enables Flyway with `clean-disabled: false`. (project-conventions.md:9-10)
> Integration tests extend `AbstractIntegrationTest`; test builders follow the `*TestBuilder` pattern. (tech-stack.md:52)
**Context**: If the alternative is data-driven (rules in a `V11__` table seeded for tests) OR exposed via REST/GraphQL, an integration test extending `AbstractIntegrationTest` is required to verify the end-to-end adjustment flow against real Postgres with Flyway applied. Migration verification must include such a test for the invoice/adjustment endpoint.
**Confidence**: High (100%).

## Finding 5: Test behavior not implementation; risk-based, critical-path focus
**Source**: `.maister/docs/standards/testing/test-writing.md:3-4`, `.maister/docs/standards/testing/test-writing.md:15-16`, `.maister/docs/standards/testing/test-writing.md:21-22`
**Evidence**:
> ### Test Behavior — Focus on what code does, not how it does it, to allow safe refactoring. (lines 3-4)
> ### Risk-Based Testing — Prioritize testing based on business criticality (lines 15-16)
> ### Critical Path Focus — Ensure core ... critical business logic are well-tested. (lines 21-22)
**Context**: Billing adjustments are financially critical (healthcare invoices) → highest risk tier → must be thoroughly tested. "Test behavior not implementation" supports a migration strategy where the SAME behavioral test suite (parity tests: same inputs → same adjustment outputs) validates that the Java implementation matches the legacy Groovy output. This parity-test approach is the recommended migration safety net and should be called out in the recommendation.
**Confidence**: High (100%).

## Finding 6: Verification command — `./mvnw test` (unit) vs `./mvnw verify` (full)
**Source**: `.maister/docs/standards/testing/project-conventions.md:15-16`, `.maister/docs/standards/backend/project-conventions.md:15-16`
**Evidence**:
> `./mvnw test` runs unit tests only; `./mvnw verify` runs the full suite including integration tests. (testing project-conventions.md:15-16)
> Run `./mvnw verify` before opening PRs to ensure the workspace compiles and integration tests pass. (backend project-conventions.md:15-16)
**Context**: The migration is "done" only when `./mvnw verify` passes (unit + Testcontainers integration) before a PR. This is the concrete acceptance gate for migration verification.
**Confidence**: High (100%).
