# Specification: Patient No-Show Tracking & Staff Alerts

## Goal

Enable clinic staff to see which patients frequently miss appointments by surfacing no-show counts as inline warnings during booking and as badges on patient detail pages, plus fix the NO_SHOW tag color inconsistency.

## User Stories

- As a receptionist, I want to see a warning when I select a patient with 3+ no-shows during booking so that I can take appropriate action before confirming the appointment.
- As a clinic staff member, I want to see a patient's no-show count on their detail page so that I have context about their appointment history at a glance.
- As a staff member viewing the appointment list, I want the NO_SHOW status tag to be orange so that I can quickly distinguish no-shows from other statuses.

## Core Requirements

1. **No-Show Count Query** -- Backend exposes a dedicated GraphQL query `patientNoShowCount(code: String!): NoShowInfo!` that returns the all-time count of NO_SHOW appointments for a given patient, along with whether the count meets or exceeds the configurable threshold. The count is computed dynamically via `COUNT` on the appointments table (no denormalized counter).

2. **Booking Warning** -- When staff selects a patient in the BookAppointmentPage form, a `usePatientNoShowCount` hook fires a query. If the count >= threshold (default 3), an orange/warning `Alert` banner appears below the patient Select field. The message includes the exact count (e.g., "This patient has 5 no-shows on record. Please confirm booking."). The warning is persistent (not dismissible), does not block submission, and disappears when the patient is deselected.

3. **Patient Detail Badge** -- PatientDetailPage shows an orange `Tag` next to the patient name (e.g., "3 No-Shows") when the no-show count > 0. Hidden when count is 0.

4. **NO_SHOW Tag Color Fix** -- In AppointmentTable, the status column color mapping adds `NO_SHOW -> 'orange'` to match the existing color in AppointmentDetailPage's `getStatusColor()`.

5. **Configurable Threshold** -- The alert threshold is stored in `application.yaml` as `clinic.noshow.alert-threshold: 3` and injected via `@Value` with a default of 3 in the service layer.

6. **Database Index** -- A V11 Flyway migration adds a composite index on `appointments(patient_id, status)` to support the count query efficiently. No new tables or columns needed.

## Visual Design

Refer to `.maister/tasks/development/2026-03-24-patient-noshow-alerts/analysis/ui-mockups.md` for ASCII mockups of all three touchpoints. Fidelity level: approximate (reuses existing Ant Design components, no pixel-perfect custom designs).

**Key layout decisions:**
- Booking warning: `Alert type="warning" showIcon` placed between patient `Form.Item` and provider `Form.Item`, with `style={{ marginBottom: 16 }}`
- Patient detail badge: Flex row wrapping `Title` and conditional `Tag color="orange"`, matching the existing pattern in `AppointmentDetailPage.tsx` lines 59-62
- NO_SHOW tag: Single line change in status-to-color ternary in `AppointmentTable.tsx` line 112

## Reusable Components

### Existing Code to Leverage

| Component | File Path | How to Leverage |
|-----------|-----------|-----------------|
| `AppointmentRepository` | `backend/.../appointment/repository/AppointmentRepository.java` | Add a `countByPatientIdAndStatus()` derived query method to this existing repository |
| `AppointmentService` | `backend/.../appointment/AppointmentService.java` | Add a `getNoShowCount(patientCode)` method that calls the repository query and compares against threshold |
| `ClinicQueryResolver` | `backend/.../medbackend/graphql/ClinicQueryResolver.java` | Add `patientNoShowCount` `@QueryMapping` method here, following the existing query pattern |
| GraphQL schema | `backend/.../resources/graphql/schema.graphqls` | Add new `NoShowInfo` type and `patientNoShowCount` query to existing schema file |
| `application.yaml` | `backend/.../resources/application.yaml` | Add `clinic.noshow.alert-threshold: 3` configuration property |
| `queryKeys.ts` | `frontend/.../shared/api/queryKeys.ts` | Add `noShowCount: (code: string) => [...]` to the `patients` key factory |
| `usePatientDetail.ts` | `frontend/.../patients/hooks/usePatientDetail.ts` | Pattern template for the new `usePatientNoShowCount` hook (same structure: GraphQL query + `useQuery` + `enabled` guard) |
| `BookAppointmentPage.tsx` | `frontend/.../appointments/BookAppointmentPage.tsx` | Modify to add `onChange` on patient Select and conditional Alert |
| `PatientDetailPage.tsx` | `frontend/.../patients/PatientDetailPage.tsx` | Modify Title section to add flex row + conditional Tag |
| `AppointmentTable.tsx` | `frontend/.../appointments/components/AppointmentTable.tsx` | Modify status color ternary on line 112 to add NO_SHOW case |
| `AppointmentDetailPage.tsx` `getStatusColor()` | `frontend/.../appointments/AppointmentDetailPage.tsx` (lines 32-45) | Reference for the correct NO_SHOW -> orange color mapping |
| PaymentModal inline Alert | `frontend/.../billing/PaymentModal.tsx` | Pattern reference for conditional Alert with `showIcon` and margin styling |
| AppointmentDetailPage title + Tag flex row | `frontend/.../appointments/AppointmentDetailPage.tsx` (lines 59-62) | Exact pattern to reuse for PatientDetailPage title row |
| `graphqlClient` | `frontend/.../shared/api/graphql/client.ts` | Used by the new hook to make GraphQL requests |
| Flyway migrations V1-V10 | `backend/.../resources/db/migration/` | V11 migration follows existing naming convention |
| `AbstractIntegrationTest` | `backend/.../test/.../integration/AbstractIntegrationTest.java` | Base class for new integration tests |
| `PatientTestBuilder` | `backend/.../test/.../integration/builders/PatientTestBuilder.java` | Test data builder for creating test patients |

### New Components Required

| Component | Justification |
|-----------|---------------|
| `usePatientNoShowCount` hook | No existing hook fetches no-show count data. Follows `usePatientDetail` pattern but queries a different endpoint. Cannot reuse `usePatientDetail` because it queries `PatientSummary` which does not include no-show data (and adding it there would cause N+1 on patient list). |
| `V11__add_patient_status_index.sql` migration | No composite index on `appointments(patient_id, status)` exists. Needed for efficient count queries. |
| `NoShowInfo` GraphQL type | No existing type returns count + threshold data. A simple type with `patientCode`, `noShowCount`, and `aboveThreshold` fields. |

## Technical Approach

**Data flow for booking warning:**
```
Patient Select onChange -> set patientCode state -> usePatientNoShowCount(patientCode) fires
  -> GraphQL query patientNoShowCount(code) -> ClinicQueryResolver.patientNoShowCount()
  -> AppointmentService.getNoShowCount(patientCode) -> AppointmentRepository.countByPatientIdAndStatus()
  -> returns { noShowCount, aboveThreshold } -> frontend renders Alert if aboveThreshold
```

**Data flow for patient detail badge:**
```
PatientDetailPage mount -> usePatientNoShowCount(code) fires -> same backend path
  -> renders Tag next to Title if noShowCount > 0
```

**Backend integration strategy:**
- The no-show count is a cross-domain query (appointment data for patient context) exposed through the appointment service, not the patient service. This avoids creating a dependency from the patient domain to the appointment domain.
- The `@Value("${clinic.noshow.alert-threshold:3}")` is injected into `AppointmentService` since it owns the appointment data and threshold logic.
- The `ClinicQueryResolver` calls `AppointmentService.getNoShowCount()` which internally resolves the patient ID via `PatientQueryService.findEntity()` and then queries the repository.

**GraphQL approach:**
- A dedicated query `patientNoShowCount(code: String!): NoShowInfo!` is added rather than extending `PatientSummary`. This avoids triggering count queries on every patient list fetch and keeps cross-domain concerns separate.
- The `NoShowInfo` type contains: `patientCode: String!`, `noShowCount: Int!`, `aboveThreshold: Boolean!`.

**NO_SHOW tag color fix:**
- Single-line change in AppointmentTable.tsx status color mapping to add `status === 'NO_SHOW' ? 'orange'` before the default `'blue'` fallback.

## Implementation Guidance

### Testing Approach
- 2-8 focused tests per implementation step group
- Test verification runs only new tests, not entire suite
- **Backend unit tests**: Mock `AppointmentRepository` in `AppointmentService` tests to verify count query returns correct values and threshold comparison works (count < threshold, count = threshold, count > threshold)
- **Backend integration test**: Extend `AbstractIntegrationTest`, use `PatientTestBuilder` to create patient, insert appointments with NO_SHOW status via repository, call the GraphQL query and verify response
- **Frontend tests**: Test `BookAppointmentPage` renders warning Alert when hook returns aboveThreshold=true, test `PatientDetailPage` renders Tag when count > 0, test AppointmentTable renders orange tag for NO_SHOW status

### Standards Compliance
- **Backend API** (`standards/backend/api.md`): Constructor injection, `@Transactional(readOnly = true)` for count query, `@QueryMapping` for GraphQL, SLF4J logger
- **Backend Models** (`standards/backend/models.md`): Spring Data JPA derived query method in repository
- **Database Migrations** (`standards/backend/migrations.md`): Flyway versioned migration V11, descriptive name, index-only (no schema changes)
- **Frontend Components** (`standards/frontend/components.md`): Functional arrow components, Ant Design v5, loading/error state handling
- **Frontend State Management** (`standards/frontend/state-management.md`): React Query `useQuery` with custom hook, centralized query keys in `queryKeys.ts`
- **Frontend TypeScript** (`standards/frontend/typescript.md`): Interface for hook return types, explicit return types on exported functions
- **Frontend Imports** (`standards/frontend/imports.md`): Relative imports only, external libraries first
- **Testing** (`standards/testing/test-writing.md`): JUnit 5 + Mockito for unit tests, `AbstractIntegrationTest` for integration, MSW for frontend API mocking, should-style test names
- **Global Minimal Implementation** (`standards/global/minimal-implementation.md`): No speculative abstractions, every method has a caller, no future stubs
- **Global Coding Style** (`standards/global/coding-style.md`): Java 4-space indent, TypeScript 2-space indent

## Out of Scope

- Blocking bookings based on no-show count (warning only, never prevents submission)
- Automated scheduled jobs for flagging/unflagging patients
- Notification bell alerts for no-shows (inline warning only)
- Patient list filtering by no-show status (future enhancement)
- Email/SMS notifications for no-shows
- Time-windowed no-show counting (all-time count per requirements)
- Adding no-show count to the REST API (GraphQL only, since the booking form uses GraphQL)
- Caching the no-show count on the Patient entity (computed dynamically)

## Success Criteria

1. Selecting a patient with >= 3 NO_SHOW appointments in BookAppointmentPage shows an orange warning Alert with the exact count
2. Selecting a patient with < 3 NO_SHOW appointments shows no warning
3. Deselecting the patient (clearing the Select) removes the warning
4. Warning does not prevent form submission
5. PatientDetailPage shows an orange Tag with no-show count next to the patient name when count > 0
6. PatientDetailPage shows no Tag when count is 0
7. AppointmentTable renders NO_SHOW status tags in orange (not blue)
8. The threshold is configurable via `clinic.noshow.alert-threshold` in application.yaml
9. The `patientNoShowCount` GraphQL query returns correct count and threshold flag
10. V11 migration adds the composite index without errors
