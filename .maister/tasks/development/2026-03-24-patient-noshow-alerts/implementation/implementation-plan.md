# Implementation Plan: Patient No-Show Tracking & Staff Alerts

## Overview
Total Steps: 20
Task Groups: 4
Expected Tests: 16-26

## Implementation Steps

### Task Group 1: Database & Repository Layer
**Dependencies:** None
**Estimated Steps:** 4

- [x] 1.0 Complete database and repository layer
  - [x] 1.1 Write 3 focused tests for the no-show count repository query
    - Unit test: `countByPatientIdAndStatus` returns correct count when patient has multiple NO_SHOW appointments
    - Unit test: `countByPatientIdAndStatus` returns 0 when patient has no NO_SHOW appointments
    - Integration test: Extend `AbstractIntegrationTest`, use `PatientTestBuilder` to create a patient, insert appointments with mixed statuses via repository, verify count query returns only NO_SHOW count
  - [x] 1.2 Create V11 Flyway migration for composite index
    - File: `backend/src/main/resources/db/migration/V11__add_patient_status_index.sql`
    - Content: `CREATE INDEX idx_appointments_patient_status ON appointments(patient_id, status);`
    - Follow naming convention from V1-V10 migrations
  - [x] 1.3 Add `countByPatientIdAndStatus` query to AppointmentRepository
    - File: `backend/src/main/java/com/clinictraining/appointment/repository/AppointmentRepository.java`
    - Add Spring Data JPA derived query: `long countByPatientIdAndStatus(Long patientId, AppointmentStatus status);`
    - No `@Query` annotation needed -- derived query is sufficient for this simple count
  - [x] 1.4 Ensure database and repository tests pass
    - Run ONLY the 3 tests written in 1.1
    - Do NOT run entire test suite

**Acceptance Criteria:**
- The 3 tests pass
- V11 migration applies cleanly (verified by integration test startup)
- Repository method returns correct NO_SHOW counts

---

### Task Group 2: Backend Service & GraphQL Layer
**Dependencies:** Group 1
**Estimated Steps:** 6

- [x] 2.0 Complete backend service and GraphQL layer
  - [x] 2.1 Write 5 focused tests for service and GraphQL resolver
    - Unit test: `getNoShowCount` returns count and `aboveThreshold=true` when count >= threshold (3)
    - Unit test: `getNoShowCount` returns count and `aboveThreshold=false` when count < threshold
    - Unit test: `getNoShowCount` returns count and `aboveThreshold=true` when count == threshold (boundary)
    - Unit test: `getNoShowCount` resolves patient by code via `PatientQueryService.findEntity()` then queries repository
    - Integration test: GraphQL query `patientNoShowCount(code)` returns correct `NoShowInfo` response with `patientCode`, `noShowCount`, `aboveThreshold` fields
  - [x] 2.2 Add configurable threshold to application.yaml
    - File: `backend/src/main/resources/application.yaml`
    - Add property: `clinic.noshow.alert-threshold: 3`
    - No profile-specific overrides needed; `@Value` default of 3 is sufficient
  - [x] 2.3 Add `getNoShowCount` method to AppointmentService
    - File: `backend/src/main/java/com/clinictraining/appointment/AppointmentService.java`
    - Inject `@Value("${clinic.noshow.alert-threshold:3}") int noShowAlertThreshold` via constructor
    - Method signature: `public NoShowInfo getNoShowCount(String patientCode)`
    - Implementation: resolve patient via `PatientQueryService.findEntity(patientCode)`, call `appointmentRepository.countByPatientIdAndStatus(patient.getId(), AppointmentStatus.NO_SHOW)`, return `NoShowInfo` with count and threshold comparison
    - Annotate with `@Transactional(readOnly = true)`
    - Use SLF4J logger for debug logging
  - [x] 2.4 Create NoShowInfo record/class
    - File: `backend/src/main/java/com/clinictraining/appointment/model/NoShowInfo.java` (or as a record)
    - Fields: `String patientCode`, `int noShowCount`, `boolean aboveThreshold`
    - Simple data carrier -- no JPA annotations, no persistence
  - [x] 2.5 Add GraphQL schema and resolver
    - Schema file: `backend/src/main/resources/graphql/schema.graphqls`
    - Add type: `type NoShowInfo { patientCode: String!, noShowCount: Int!, aboveThreshold: Boolean! }`
    - Add query: `patientNoShowCount(code: String!): NoShowInfo!`
    - Resolver file: `backend/src/main/java/com/clinictraining/medbackend/graphql/ClinicQueryResolver.java`
    - Add `@QueryMapping` method: `public NoShowInfo patientNoShowCount(@Argument String code)` that delegates to `AppointmentService.getNoShowCount(code)`
    - Follow existing query patterns in the resolver (constructor injection, direct delegation)
  - [x] 2.6 Ensure service and GraphQL tests pass
    - Run ONLY the 5 tests written in 2.1
    - Do NOT run entire test suite

**Acceptance Criteria:**
- The 5 tests pass
- GraphQL query returns correct NoShowInfo for patients with and without no-shows
- Threshold comparison works at boundary (count == 3)
- Configuration property is injected correctly with default fallback

---

### Task Group 3: Frontend Layer
**Dependencies:** Group 2
**Estimated Steps:** 7

- [x] 3.0 Complete frontend layer
  - [x] 3.1 Write 6 focused tests for frontend components
    - Test: `usePatientNoShowCount` hook returns no-show data when given a valid patient code (MSW mock)
    - Test: `usePatientNoShowCount` hook is disabled (does not fire) when patient code is undefined/null
    - Test: `BookAppointmentPage` renders warning Alert when hook returns `aboveThreshold: true`
    - Test: `BookAppointmentPage` does not render warning Alert when hook returns `aboveThreshold: false`
    - Test: `PatientDetailPage` renders orange Tag with count when `noShowCount > 0`
    - Test: `AppointmentTable` renders NO_SHOW status tag in orange color
  - [x] 3.2 Add query key for noShowCount to queryKeys.ts
    - File: `frontend/med-frontend/src/shared/api/queryKeys.ts`
    - Add to the `patients` key factory: `noShowCount: (code: string) => [...queryKeys.patients.all, 'noShowCount', code] as const`
  - [x] 3.3 Create usePatientNoShowCount hook
    - File: `frontend/med-frontend/src/features/patients/hooks/usePatientNoShowCount.ts`
    - Follow `usePatientDetail` hook pattern: GraphQL query + `useQuery` + `enabled` guard
    - GraphQL query: `query PatientNoShowCount($code: String!) { patientNoShowCount(code: $code) { patientCode noShowCount aboveThreshold } }`
    - Interface: `NoShowInfo { patientCode: string; noShowCount: number; aboveThreshold: boolean; }`
    - Return type: `{ noShowCount: number; aboveThreshold: boolean; isLoading: boolean; }`
    - Use `enabled: !!patientCode` to prevent firing when no patient is selected
    - Graceful degradation: on error, return defaults (`noShowCount: 0, aboveThreshold: false`). Never block booking flow. Log error to console.
    - Use `graphqlClient` from `../../../shared/api/graphql/client`
    - Use query key from `queryKeys.patients.noShowCount(code)`
  - [x] 3.4 Add booking warning to BookAppointmentPage
    - File: `frontend/med-frontend/src/features/appointments/BookAppointmentPage.tsx`
    - Add `onChange` handler to patient `Select` that sets a local `selectedPatientCode` state (use form field value directly via the onChange callback parameter, avoid dual state with form)
    - Call `usePatientNoShowCount(selectedPatientCode)` hook
    - Render conditional `Alert` between patient `Form.Item` and provider `Form.Item`:
      ```
      {aboveThreshold && (
        <Alert
          type="warning"
          showIcon
          message={`This patient has ${noShowCount} no-shows on record. Please confirm booking.`}
          style={{ marginBottom: 16 }}
        />
      )}
      ```
    - Warning remains visible as long as flagged patient is selected (including after failed submission)
    - Warning disappears when patient is deselected (handle `allowClear` / undefined value)
    - Warning does NOT block form submission
    - Reference mockup: `analysis/ui-mockups.md` Mockup 1
  - [x] 3.5 Add no-show badge to PatientDetailPage
    - File: `frontend/med-frontend/src/features/patients/PatientDetailPage.tsx`
    - Call `usePatientNoShowCount(patient.patientCode)` hook
    - Wrap existing `Title level={2}` in a flex row div (reuse exact pattern from `AppointmentDetailPage.tsx` lines 59-62):
      ```
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={2}>{patient.firstName} {patient.lastName}</Title>
        {noShowCount > 0 && <Tag color="orange">{noShowCount} No-Shows</Tag>}
      </div>
      ```
    - Hidden when count is 0
    - Reference mockup: `analysis/ui-mockups.md` Mockup 2
  - [x] 3.6 Fix NO_SHOW tag color in AppointmentTable
    - File: `frontend/med-frontend/src/features/appointments/components/AppointmentTable.tsx`
    - Line 112: Change status color ternary from:
      `const color = status === 'CONFIRMED' ? 'green' : status === 'CANCELLED' ? 'red' : 'blue';`
      to:
      `const color = status === 'CONFIRMED' ? 'green' : status === 'CANCELLED' ? 'red' : status === 'NO_SHOW' ? 'orange' : 'blue';`
    - Single-line change, aligns with `AppointmentDetailPage.tsx` `getStatusColor()` mapping
    - Reference mockup: `analysis/ui-mockups.md` Mockup 3
  - [x] 3.7 Ensure frontend tests pass
    - Run ONLY the 6 tests written in 3.1
    - Do NOT run entire test suite

**Acceptance Criteria:**
- The 6 tests pass
- Booking warning appears for patients with >= 3 no-shows and disappears on deselection
- Patient detail badge shows count when > 0, hidden when 0
- NO_SHOW tags render in orange in AppointmentTable
- Hook degrades gracefully on error (no blocking)

---

### Task Group 4: Test Review & Gap Analysis
**Dependencies:** Groups 1, 2, 3
**Estimated Steps:** 3

- [x] 4.0 Review and fill critical test gaps
  - [x] 4.1 Review tests from previous groups (14 existing tests)
    - Group 1: 3 tests (repository query)
    - Group 2: 5 tests (service + GraphQL)
    - Group 3: 6 tests (hook + components)
  - [x] 4.2 Analyze gaps for THIS feature only
    - Check: boundary case where patient code does not exist (backend should throw IllegalArgumentException)
    - Check: BookAppointmentPage clears warning when patient is deselected (allowClear)
    - Check: PatientDetailPage does not render Tag when noShowCount is exactly 0
    - Check: GraphQL query with threshold at boundary (exactly 3 no-shows)
    - Check: integration test verifying end-to-end flow from GraphQL query to correct response
  - [x] 4.3 Write up to 8 additional strategic tests and run all feature tests
    - Add missing boundary/edge case tests identified in 4.2
    - Run feature-specific tests only (expect 14-22 total)
    - Verify all pass

**Acceptance Criteria:**
- All feature tests pass (14-22 total)
- No more than 8 additional tests added
- Boundary cases covered (threshold exactly at 3, patient not found, zero count)

---

## Execution Order

1. Group 1: Database & Repository Layer (4 steps, no dependencies)
2. Group 2: Backend Service & GraphQL Layer (6 steps, depends on Group 1)
3. Group 3: Frontend Layer (7 steps, depends on Group 2)
4. Group 4: Test Review & Gap Analysis (3 steps, depends on Groups 1-3)

## Spec Audit Findings Addressed

The following findings from the spec audit are incorporated into this plan:

| Finding | Severity | How Addressed |
|---------|----------|---------------|
| Correct frontend file paths | High | All steps use fully qualified paths (e.g., `frontend/med-frontend/src/features/...`) |
| Warning persists after failed submission | High | Step 3.4 explicitly states warning remains while patient is selected, including after failed submission |
| @Value default of 3 is sufficient | High | Step 2.2 states no profile-specific overrides needed |
| Use `aboveThreshold` (not `isAboveThreshold`) | Medium | All references use `aboveThreshold` consistently |
| Hook degrades gracefully | Medium | Step 3.3 specifies error handling: return defaults, log to console, never block booking |
| Hook location in patients/hooks/ | Medium | Step 3.3 specifies `src/features/patients/hooks/usePatientNoShowCount.ts` |
| Use form field value directly | Medium | Step 3.4 uses onChange callback parameter directly, avoids dual state |

## Standards Compliance

Follow standards from `.maister/docs/standards/`:

**Global (always applicable):**
- `global/minimal-implementation.md` -- No speculative abstractions, every method has a caller
- `global/coding-style.md` -- Java 4-space indent, TypeScript 2-space indent
- `global/conventions.md` -- Trunk-based development, pre-PR verification

**Backend:**
- `backend/api.md` -- Constructor injection, `@Transactional(readOnly = true)`, `@QueryMapping`, SLF4J logger
- `backend/models.md` -- Spring Data JPA derived query, no Lombok
- `backend/migrations.md` -- Flyway versioned V11, descriptive name

**Frontend:**
- `frontend/components.md` -- Functional arrow components, Ant Design v5, loading/error states
- `frontend/state-management.md` -- React Query `useQuery` with custom hook, centralized query keys
- `frontend/typescript.md` -- Interface for hook return types, explicit return types on exports
- `frontend/imports.md` -- Relative imports only, external libraries first

**Testing:**
- `testing/test-writing.md` -- JUnit 5 + Mockito, should-style names, `AbstractIntegrationTest`, MSW v2, builder pattern

## Notes

- Test-Driven: Each group starts with 2-8 tests
- Run Incrementally: Only new tests after each group
- Mark Progress: Check off steps as completed
- Reuse First: Prioritize existing components from spec (PaymentModal Alert pattern, AppointmentDetailPage flex row pattern, usePatientDetail hook pattern)
- Graceful Degradation: The no-show check must never block the booking flow or patient detail page
- Audit Compliance: All high/medium findings from the spec audit are addressed in the relevant steps
