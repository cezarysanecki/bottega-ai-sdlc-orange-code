## Test Writing

### Test Behavior
Focus on what code does, not how it does it, to allow safe refactoring.

### Clear Names
Use descriptive names explaining what's tested and expected (`shouldReturnErrorWhenUserNotFound`).

### Mock External Dependencies
Isolate tests by mocking databases, APIs, and external services.

### Fast Execution
Keep unit tests fast (milliseconds) so developers run them frequently.

### Risk-Based Testing
Prioritize testing based on business criticality and likelihood of bugs.

### Balance Coverage and Velocity
Adjust test coverage based on project needs and team workflow.

### Critical Path Focus
Ensure core user workflows and critical business logic are well-tested.

### Appropriate Depth
Match edge case testing to the risk profile of the code.

### JUnit 5 with Mockito Extension
Unit tests use `@ExtendWith(MockitoExtension.class)`. Dependencies mocked with `@Mock`, class under test with `@InjectMocks`.

### Should-Style Test Names
Test method names use camelCase with `should` prefix:
```java
void shouldGenerateInvoiceForEncounterWithSingleProcedure() { ... }
void shouldApplySeniorDiscountForPatientsOver65() { ... }
```

### Test Data Builder Pattern
Create test data using fluent builders with static factory methods and sensible defaults:
```java
PaymentRequest request = aPaymentRequest()
    .forInvoice("INV-1001")
    .withAmount(5000)
    .build();
```

### Package-Private Test Classes
Test classes use package-private access (no `public` modifier) per JUnit 5 convention.

### AbstractIntegrationTest Base Class
Integration tests extend `AbstractIntegrationTest` which provides:
- Shared Testcontainers PostgreSQL container (singleton pattern)
- `@SpringBootTest` with `test` profile
- `@Transactional` for automatic rollback

### MSW for Frontend API Mocking
Frontend tests use Mock Service Worker (MSW) v2 for API intercepting. Handlers defined in `src/mocks/`.

### Coverage Threshold
Maintain test coverage above 70%. Unit tests required for all business logic. Integration tests required for API endpoints. Frontend components should have corresponding tests.
