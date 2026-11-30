# Code Review Report

**Date**: 2026-03-25
**Path**: Patient No-Show Tracking & Staff Alerts (16 files across backend, frontend, tests)
**Scope**: all (quality, security, performance, best practices)
**Status**: Warning -- Issues Found

## Summary
- **Critical**: 1 issue
- **Warnings**: 5 issues
- **Info**: 4 issues

---

## Critical Issues

### C1. Hardcoded JWT secret in application.yaml

- **Location**: `backend/src/main/resources/application.yaml:37`
- **Category**: Security
- **Description**: The JWT signing secret `dev-secret-key-change-in-production` is hardcoded in the default (non-profile-specific) configuration. While this is a pre-existing issue and not introduced by the no-show feature, it is present in the file listed as modified in this feature scope.
- **Risk**: If deployed without overriding, any actor who reads the source can forge valid JWT tokens and access all REST endpoints.
- **Recommendation**: Move the secret to an environment variable or external secrets manager. Use a placeholder that causes startup failure if not overridden (e.g., `${JWT_SECRET:}` with a `@Value` validation that rejects blank). This issue pre-dates this feature but is noted for completeness.
- **Fixable**: true (configuration change)

---

## Warnings

### W1. NoShowGraphQLIT does not use @Transactional -- test data accumulates across runs

- **Location**: `backend/src/test/java/com/clinictraining/integration/NoShowGraphQLIT.java:40`
- **Category**: Quality / Best Practices
- **Description**: The class uses `SpringBootTest.WebEnvironment.RANDOM_PORT` with `TestRestTemplate`, which executes HTTP requests in a separate thread from the test. This means `@Transactional` rollback would not work here. However, unlike `AppointmentNoShowCountIT` (which properly uses `@Transactional`), this test has no cleanup mechanism. Test data (patients, providers, appointments) persists in the embedded database for the duration of the test suite run.
- **Risk**: If multiple integration tests share the same embedded database, accumulated seed data can cause flaky assertions (e.g., counts may include data from other tests or from `DataBootstrapRunner`).
- **Recommendation**: Add a `@AfterEach` method that deletes the test-created appointments, or use `@DirtiesContext` to force a fresh application context. Alternatively, assert relative counts rather than absolute values.
- **Fixable**: true

### W2. GraphQL patientNoShowCount query is unauthenticated

- **Location**: `backend/src/main/resources/graphql/schema.graphqls:11`, `ClinicQueryResolver.java:91`
- **Category**: Security
- **Description**: Per project architecture, the GraphQL endpoint is publicly accessible (no JWT required). The `patientNoShowCount` query exposes patient-specific behavioral data (no-show history) to any unauthenticated caller.
- **Risk**: While this is consistent with the existing project convention (GraphQL is public), exposing patient behavioral data without authentication is a privacy concern in a healthcare context. An external actor could enumerate patient codes and retrieve no-show histories.
- **Recommendation**: This is a known architectural decision per the project standards. Consider adding authentication to sensitive patient queries as a future enhancement. No action required for this feature specifically, but flag for the team.
- **Fixable**: false (architecture decision)

### W3. console.error in production hook code

- **Location**: `frontend/med-frontend/src/features/patients/hooks/usePatientNoShowCount.ts:46`
- **Category**: Best Practices
- **Description**: The hook logs errors via `console.error('Failed to fetch patient no-show count:', error)`. This will appear in production browser consoles and may leak internal details (GraphQL error messages, network errors).
- **Recommendation**: Remove the `console.error` call. React Query's `error` state is already available to consuming components. If centralized error tracking is needed, use an error reporting service rather than console output.
- **Fixable**: true

### W4. No staleTime configured on no-show count query

- **Location**: `frontend/med-frontend/src/features/patients/hooks/usePatientNoShowCount.ts:32-43`
- **Category**: Performance
- **Description**: The `useQuery` call does not set `staleTime`. On `BookAppointmentPage`, the hook is invoked on every patient selection change. Without `staleTime`, React Query will refetch on every window focus and component remount, generating unnecessary GraphQL requests for data that changes infrequently (only when an appointment is marked as no-show).
- **Recommendation**: Add `staleTime: 60_000` (or similar) to avoid redundant refetches. No-show counts change rarely within a single booking session.
- **Fixable**: true

### W5. Long-to-int cast in getNoShowCount without overflow guard

- **Location**: `backend/src/main/java/com/clinictraining/appointment/AppointmentService.java:69`
- **Category**: Quality
- **Description**: The repository returns `long` from `countByPatientIdAndStatus`, which is cast to `int` via `(int) count` when constructing `NoShowInfo`. If a patient somehow accumulated more than `Integer.MAX_VALUE` no-shows, this would silently overflow.
- **Risk**: Extremely low in practice (a patient would need over 2 billion no-shows). The `NoShowInfo` record and GraphQL schema both use `int`/`Int!`.
- **Recommendation**: Use `Math.toIntExact(count)` instead of `(int) count` to fail fast on overflow rather than silently wrapping. Alternatively, accept this as a non-issue given the domain.
- **Fixable**: true

---

## Informational

### I1. Integration tests use @ActiveProfiles("demo") instead of "test" profile

- **Location**: `AppointmentNoShowCountIT.java:31`, `NoShowGraphQLIT.java:39`
- **Category**: Best Practices
- **Description**: Both integration test classes use `@ActiveProfiles("demo")` with embedded PostgreSQL. The project standards mention a `test` profile that uses Testcontainers with Flyway clean enabled. The demo profile works but includes `DataBootstrapRunner` seed data which could interfere with count-based assertions.
- **Recommendation**: Consider whether the `test` profile with `AbstractIntegrationTest` base class would be more appropriate. The demo profile approach works but deviates from the documented testing convention.

### I2. Hardcoded room codes in BookAppointmentPage

- **Location**: `frontend/med-frontend/src/features/appointments/BookAppointmentPage.tsx:153-158`
- **Category**: Quality
- **Description**: Room options (ROOM-101 through ROOM-104) are hardcoded in the component. This pre-dates the no-show feature and is not introduced by it, but it is in a file modified by this feature.
- **Recommendation**: Fetch rooms from the backend to stay consistent with dynamic data patterns used elsewhere.

### I3. AppointmentTable noShowMutation does not invalidate patient no-show cache

- **Location**: `frontend/med-frontend/src/features/appointments/components/AppointmentTable.tsx:53-63`
- **Category**: Quality
- **Description**: When the "Mark No Show" button is clicked, `noShowMutation.onSuccess` invalidates `['appointments']` queries but does not invalidate the patient's no-show count cache (`queryKeys.patients.noShowCount`). If a user marks a no-show on the appointments page and then navigates to book an appointment for the same patient, the stale cached count may not reflect the newly added no-show.
- **Recommendation**: Add `queryClient.invalidateQueries({ queryKey: ['patients'] })` or the specific no-show count key in the `noShowMutation.onSuccess` callback.
- **Fixable**: true

### I4. usePatientNoShowCount fires with empty string when no patient selected

- **Location**: `frontend/med-frontend/src/features/appointments/BookAppointmentPage.tsx:23`
- **Category**: Quality
- **Description**: When no patient is selected, `selectedPatientCode` is `undefined`, and the hook receives `''` (empty string). The `enabled: !!patientCode` guard correctly evaluates `!!''` to `false`, so no request is made. This works correctly but is somewhat fragile -- a future refactor passing `undefined` directly would be cleaner.
- **Recommendation**: Minor style preference. The current implementation is functionally correct.

---

## Metrics
- Max function length: ~40 lines (`bookAppointment` in AppointmentService.java)
- Max nesting depth: 3 levels (AppointmentTable actions column)
- Potential vulnerabilities: 1 critical (pre-existing JWT secret), 1 warning (unauthenticated patient data)
- N+1 query risks: 0 (countByPatientIdAndStatus is a single aggregate query, covered by new index)
- Files analyzed: 16
- New database migration: V11 adds composite index on `(patient_id, status)` -- correctly supports the new count query

## Prioritized Recommendations

1. **Address JWT secret hardcoding** (Critical, pre-existing) -- move to environment variable with fail-safe validation
2. **Add cache invalidation for no-show count on status change** (Info/I3) -- ensures UI consistency when marking no-shows from the appointments table
3. **Remove console.error from usePatientNoShowCount** (Warning/W3) -- avoids leaking error details in production
4. **Add staleTime to no-show count query** (Warning/W4) -- reduces unnecessary network requests
5. **Add test cleanup to NoShowGraphQLIT** (Warning/W1) -- prevents potential test flakiness
6. **Use Math.toIntExact for long-to-int cast** (Warning/W5) -- defensive coding improvement
