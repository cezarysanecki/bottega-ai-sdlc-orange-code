# Codebase Analysis Report

**Date**: 2026-03-24
**Task**: Patient No-Show Tracking & Staff Alerts
**Description**: The clinic wants to know which patients frequently miss appointments without canceling. After a certain number of no-shows, the staff should be alerted when that patient books again.
**Analyzer**: codebase-analyzer skill (3 Explore agents: File Discovery, Code Analysis, Pattern Mining)

---

## Summary

The codebase already has the foundational building blocks for no-show tracking: the `NO_SHOW` status exists in `AppointmentStatus`, the frontend has a "Mark No Show" button, and `appointment_status_history` tracks all status transitions. What is missing is (1) a mechanism to count no-shows per patient, (2) a threshold-based alert trigger during booking, and (3) a staff-facing alert in the UI. The existing reminder/notification infrastructure (in-memory queue with frontend polling) provides a reusable pattern for delivering these alerts.

---

## Files Identified

### Primary Files

**backend/src/main/java/com/clinictraining/appointment/AppointmentService.java** (~230 lines)
- Contains `bookAppointment()` and `updateStatus()` -- the two methods that must be extended
- `bookAppointment()` is the insertion point for no-show alert logic (after patient lookup, before/after save)
- `updateStatus()` transitions appointments to `NO_SHOW` but does not track cumulative counts

**backend/src/main/java/com/clinictraining/appointment/repository/AppointmentRepository.java** (40 lines)
- Spring Data JPA repository; needs a new query to count no-show appointments by patient
- Already has `findByStatus()` and patient-based lookup patterns

**backend/src/main/java/com/clinictraining/appointment/model/AppointmentStatus.java** (10 lines)
- Enum with `NO_SHOW` already defined -- no changes needed

**backend/src/main/java/com/clinictraining/appointment/model/Appointment.java** (182 lines)
- JPA entity with patient FK, status field, timestamps -- no changes needed for core tracking
- Patient relationship is the key for counting historical no-shows

**backend/src/main/java/com/clinictraining/patient/model/Patient.java** (189 lines)
- Core patient entity -- currently has no alert/flag fields
- May need a `noShowCount` cached field or the count can be computed dynamically from appointments

**backend/src/main/java/com/clinictraining/medbackend/web/AppointmentController.java**
- REST controller for `POST /api/appointments` and `PATCH /api/appointments/{id}/status`
- Response may need to include no-show alert information when booking

**backend/src/main/java/com/clinictraining/medbackend/reminder/ReminderQueue.java** (23 lines)
- In-memory BlockingQueue pattern for staff notifications
- Reusable for no-show alerts (enqueue alert message when high-risk patient books)

**backend/src/main/java/com/clinictraining/medbackend/reminder/ReminderMessage.java** (40 lines)
- Message DTO with appointmentId, patientCode, providerCode, scheduledFor, message
- Can be extended or a parallel NoShowAlertMessage can follow the same pattern

**frontend/med-frontend/src/features/appointments/components/AppointmentTable.tsx**
- Already has `noShowMutation` and "Mark No Show" button
- Needs visual indicator (badge/tag) for patients flagged as frequent no-shows

### Related Files

**backend/src/main/resources/db/migration/V8__appointment_status_history.sql**
- Tracks status transitions; can be queried to count NO_SHOW transitions per patient
- Alternative to counting directly from appointments table

**backend/src/main/resources/db/migration/** (V1-V10)
- Next migration will be V11; needed for any new tables/columns (e.g., no_show_alert_log)

**backend/src/main/java/com/clinictraining/medbackend/reminder/ReminderJob.java**
- Scheduled job pattern; reference for implementing periodic no-show count recalculation if needed

**frontend/med-frontend/src/features/notifications/hooks/useNotificationPolling.ts**
- Polls `/api/notifications/poll` every 30s; alerts could flow through this existing channel

**frontend/med-frontend/src/features/notifications/NotificationBell.tsx**
- Bell icon in header; no-show alerts would appear here via existing infrastructure

**frontend/med-frontend/src/features/notifications/components/NotificationItem.tsx**
- Renders individual notifications; may need a distinct style for no-show alerts

**frontend/med-frontend/src/shared/api/queryKeys.ts**
- Centralized React Query key factory; new keys needed if adding patient no-show endpoints

**backend/src/main/java/com/clinictraining/patient/PatientQueryService.java**
- Patient lookup service used by AppointmentService; may need method to retrieve no-show count

**backend/src/test/java/com/clinictraining/integration/AbstractIntegrationTest.java**
- Base class for integration tests (Testcontainers); new tests should extend this

**backend/src/test/java/com/clinictraining/integration/builders/PatientTestBuilder.java**
- Test data builder for Patient; useful for writing no-show tracking tests

---

## Current Functionality

### Status Quo

The system already supports marking appointments as `NO_SHOW` through both the REST API (`PATCH /api/appointments/{id}/status`) and the frontend ("Mark No Show" button in AppointmentTable). Status changes are recorded in `appointment_status_history` with timestamps and user attribution.

However, no-show data is purely historical -- the system does not aggregate it, does not track per-patient no-show counts, and does not generate any alerts or warnings when a frequent no-show patient books a new appointment.

### Key Components/Functions

- **AppointmentService.bookAppointment()**: Validates patient/provider, checks scheduling conflicts, creates appointment with SCHEDULED status. This is the primary insertion point for no-show alert logic.
- **AppointmentService.updateStatus()**: Transitions appointment status (including to NO_SHOW). This is where no-show count could be incremented.
- **AppointmentRepository.findByStatus()**: Can find all NO_SHOW appointments but lacks patient-scoped counting.
- **ReminderQueue.enqueue()/drain()**: In-memory notification delivery. Staff alerts could use this channel.
- **NotificationBell + useNotificationPolling**: Frontend polls for and displays notifications. Already functional.

### Data Flow

**Current no-show marking flow:**
```
Staff clicks "Mark No Show" in AppointmentTable
  -> noShowMutation -> PATCH /api/appointments/{id}/status (body: NO_SHOW)
  -> AppointmentController.updateStatus()
  -> AppointmentService.updateStatus() -> sets status to NO_SHOW, appends to legacyNotes
  -> appointment_status_history records the transition
  (end -- no further action taken)
```

**Current booking flow (where alert would be injected):**
```
Staff submits BookAppointmentForm
  -> useBookAppointment -> POST /api/appointments
  -> AppointmentController.create()
  -> AppointmentService.bookAppointment()
     -> patientQueryService.findEntity(patientCode)   <-- patient loaded here
     -> providerRepository lookup
     -> conflict check
     -> create & save Appointment(SCHEDULED)
  -> returns AppointmentResponse to frontend
  (no no-show check happens)
```

---

## Dependencies

### Imports (What the Booking Flow Depends On)

- **AppointmentRepository**: JPA persistence for appointments
- **PatientQueryService**: Patient lookup by code
- **ProviderRepository**: Provider lookup by code
- **ClinicClock**: Timezone-aware clock for timestamps
- **MeterRegistry**: Micrometer metrics instrumentation
- **ReminderQueue**: In-memory notification queue (not currently used in booking, but available)

### Consumers (What Depends on AppointmentService)

- **AppointmentController** (`web` package): REST endpoint for booking and status updates
- **ClinicQueryResolver** (`graphql` package): GraphQL `createAppointment` mutation
- **ReminderJob**: Queries upcoming appointments for reminders
- **AppointmentTable.tsx**: Frontend component displaying appointments

**Consumer Count**: 4+ files directly depend on AppointmentService
**Impact Scope**: Medium -- changes to booking response or service signatures affect REST, GraphQL, and frontend consumers

---

## Test Coverage

### Test Files

- **No appointment-specific tests exist.** There are no `*Appointment*Test*.java` files in the test directory.
- **AbstractIntegrationTest**: Provides Testcontainers PostgreSQL base for integration tests
- **PatientTestBuilder**: Available for constructing test patients
- **InvoiceTestBuilder**: Available as a pattern reference for creating an AppointmentTestBuilder

### Coverage Assessment

- **Appointment test count**: 0 tests (critical gap)
- **Gaps**: No unit tests for AppointmentService, no integration tests for booking flow, no tests for status transitions. The new no-show feature will need to establish appointment test coverage from scratch.
- **Existing test patterns**: JUnit 5 + Mockito for unit tests, AbstractIntegrationTest + Testcontainers for integration tests, builder pattern for test data

---

## Coding Patterns

### Naming Conventions

- **Entities**: PascalCase, singular noun (Appointment, Patient, ReminderLog)
- **Services**: `{Domain}Service` (AppointmentService, PatientQueryService)
- **Repositories**: `{Entity}Repository` (AppointmentRepository)
- **Controllers**: `{Domain}Controller` under `web` package
- **DTOs/Messages**: Descriptive nouns (ReminderMessage, AppointmentResponse)
- **Migrations**: `V{N}__{description}.sql` (Flyway versioned)
- **Frontend hooks**: `use{Action}` (useBookAppointment, useNotificationPolling)
- **Frontend components**: PascalCase files (AppointmentTable.tsx, NotificationBell.tsx)

### Architecture Patterns

- **Style**: Domain-driven layered monolith; domain logic in `com.clinictraining.*`, application layer in `com.clinictraining.medbackend.*`
- **Dependency injection**: Constructor injection (no @Autowired)
- **Transactions**: Declarative @Transactional on service methods
- **Error handling**: IllegalArgumentException for not-found, IllegalStateException for business rule violations
- **Metrics**: Micrometer Timer/Counter instrumentation in service methods
- **Logging**: SLF4J with logger named `log`
- **DTO mapping**: MapStruct via centralized ApiMapper
- **State Management (frontend)**: React Query for server state, Redux Toolkit for billing only, Context API for auth/notifications

---

## Complexity Assessment

| Factor | Value | Level |
|--------|-------|-------|
| Files to modify | 6-8 backend + 3-4 frontend | Medium |
| Dependencies | 7 imports in AppointmentService | Medium |
| Consumers | 4+ direct consumers of AppointmentService | Medium |
| Test Coverage | 0 appointment tests | High (gap) |

### Overall: Moderate

The feature touches a well-defined domain (appointments + patients) and can leverage existing infrastructure (NO_SHOW status, notification queue, polling UI). The main complexity drivers are: (1) the cross-domain nature (appointment domain needs to query patient history), (2) the need to surface alerts through the existing notification channel, and (3) the complete absence of appointment-level tests, requiring test infrastructure to be built alongside the feature.

---

## Key Findings

### Strengths
- `NO_SHOW` status already exists in the enum and is used in the frontend -- no schema changes needed for the core status
- `appointment_status_history` table already tracks all status transitions with timestamps, providing audit trail for no-show events
- The reminder/notification infrastructure (ReminderQueue -> poll endpoint -> NotificationBell) is a proven pattern that can be reused for no-show alerts
- The "Mark No Show" button already exists in the frontend, meaning staff workflow for recording no-shows is established
- AppointmentRepository already has patient-based query patterns that can be extended

### Concerns
- Zero test coverage for the appointment domain -- any changes carry elevated regression risk
- The notification system is in-memory only (BlockingQueue) -- alerts are lost on server restart; this limitation will also affect no-show alerts
- The booking flow currently has no concept of "warnings" or "advisory responses" -- the API returns a simple AppointmentResponse, so a new mechanism is needed to communicate no-show alerts to the frontend
- AppointmentService.bookAppointment() has no existing hook points or event publishing -- alert logic will need to be directly added or an event-based approach introduced

### Opportunities
- This feature can establish the first appointment-domain test suite, improving overall coverage
- A `countByPatientAndStatus` repository query is a natural, reusable addition to AppointmentRepository
- The alert mechanism (warning metadata in booking response or notification push) can be generalized for future patient-level alerts (e.g., outstanding balance, insurance issues)
- The `appointment_status_history` table can serve as the source of truth for no-show counts, avoiding denormalization

---

## Impact Assessment

- **Primary changes**: AppointmentService (add no-show count check in booking flow), AppointmentRepository (add count query), AppointmentController (modify booking response to include alert data), new NoShowAlertService or inline logic
- **Related changes**: ReminderQueue/Message or new alert queue, AppointmentResponse DTO, frontend BookAppointmentForm or AppointmentTable (display alert), notification components (style no-show alerts distinctly)
- **Database changes**: V11 migration -- either a new `patient_no_show_alerts` table or a computed approach using existing `appointments`/`appointment_status_history` tables
- **Test updates**: New AppointmentServiceTest (unit), new integration test for booking with no-show alert, frontend component tests for alert display

### Risk Level: Low-Medium

The core logic is straightforward (count no-shows, compare to threshold, generate alert). Risk is mitigated by the existing NO_SHOW status and notification infrastructure. The primary risk factor is the lack of existing appointment tests, meaning there is no safety net for regressions in the booking flow. The in-memory notification queue limitation is a pre-existing architectural constraint, not introduced by this feature.

---

## Recommendations

### Implementation Strategy

**Approach: Enhance booking flow with inline no-show check + notification push**

1. **Backend -- Repository layer**: Add `countByPatientIdAndStatus(Long patientId, AppointmentStatus status)` to `AppointmentRepository`. This gives a fast, indexed count of NO_SHOW appointments per patient.

2. **Backend -- Service layer**: In `AppointmentService.bookAppointment()`, after patient lookup and before/after save, query the no-show count. If it meets or exceeds a configurable threshold (e.g., `clinic.noshow.alert-threshold=3` via application properties), push an alert to the ReminderQueue (or a new dedicated alert queue) with a descriptive message.

3. **Backend -- Response enrichment**: Extend the booking API response (or add a new field to `AppointmentResponse`) to include a `noShowWarning` flag and count, so the frontend can display an immediate inline alert when the booking is confirmed.

4. **Backend -- Migration**: V11 migration is optional if using a computed count from the appointments table (preferred for simplicity). If caching the count on the patient entity, add a `no_show_count` column to the `patients` table.

5. **Frontend -- Booking alert**: When `BookAppointmentForm` receives a response with `noShowWarning: true`, display an Ant Design `Alert` component (type: warning) showing the patient's no-show history and count.

6. **Frontend -- Notification channel**: No-show alerts pushed to ReminderQueue will flow through the existing `useNotificationPolling` -> `NotificationBell` -> `NotificationDropdown` path. Add a distinct visual treatment (e.g., orange/warning color) for no-show alert notification items.

### Backward Compatibility

- Adding a new optional field to `AppointmentResponse` is backward-compatible (existing consumers ignore unknown fields)
- No changes to the `AppointmentStatus` enum or database schema for appointments
- The GraphQL `createAppointment` mutation should also return alert info (extend the schema)

### Testing Strategy

- **Unit test**: `AppointmentServiceTest` -- mock `AppointmentRepository.countByPatientIdAndStatus()`, verify alert is generated when count >= threshold, verify no alert when count < threshold
- **Integration test**: Extend `AbstractIntegrationTest` -- create a patient with N no-show appointments, book a new appointment, verify the alert appears in the response and in the notification queue
- **Frontend test**: Test `BookAppointmentForm` renders warning alert when response includes `noShowWarning: true`

### Configuration

- Make the no-show threshold configurable via `application.properties` (e.g., `clinic.noshow.alert-threshold=3`)
- Consider a time window for counting (e.g., last 12 months) to avoid penalizing patients indefinitely

---

## Next Steps

The orchestrator should invoke the gap-analyzer to identify specific implementation gaps, determine the exact files and methods to create or modify, and produce a detailed specification for the no-show tracking and alert feature.
