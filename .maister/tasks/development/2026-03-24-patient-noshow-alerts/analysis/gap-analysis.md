# Gap Analysis: Patient No-Show Tracking & Staff Alerts

## Summary
- **Risk Level**: Low-Medium
- **Estimated Effort**: Medium
- **Detected Characteristics**: modifies_existing_code, creates_new_entities, involves_data_operations, ui_heavy

## Task Characteristics
- Has reproducible defect: no
- Modifies existing code: yes
- Creates new entities: yes
- Involves data operations: yes (READ no-show count, computed from existing appointment data)
- UI heavy: yes (booking warning banner, patient detail badge)

---

## Gaps Identified

### Missing Features

1. **No-show count query**: `AppointmentRepository` has no method to count appointments by patient and status. A `countByPatientIdAndStatus(Long patientId, AppointmentStatus status)` query is needed. Evidence: reviewed `AppointmentRepository.java` -- existing methods are `findByStatus()`, `findOverlappingAppointments()`, `findScheduledBetween()`, none accept a patient ID + status combination for counting.

2. **No-show check in booking flow**: `AppointmentService.bookAppointment()` (line 108-145) performs patient lookup, conflict check, and saves -- but has zero logic related to no-show history. The method returns a bare `Appointment` entity with no metadata about warnings.

3. **Warning data in booking response**: The booking flow returns `AppointmentResponse` (mapped via `ApiMapper.toResponse()`). This DTO has no warning/alert fields. The GraphQL `Appointment` type also lacks any warning fields. The `createAppointment` mutation returns `Appointment!` which has no no-show metadata.

4. **Patient no-show count endpoint**: No REST or GraphQL endpoint returns a patient's no-show count. `PatientController` returns `PatientSummaryDto` which contains only: patientCode, firstName, lastName, dateOfBirth, insurancePlanCode, insuranceProvider. The GraphQL `PatientSummary` type mirrors this exactly. Neither has a noShowCount field.

5. **Patient detail page no-show display**: `PatientDetailPage.tsx` shows Demographics and Insurance tabs via `PatientInfoCard` and `InsuranceCard`. There is no no-show count, badge, or visual flag anywhere on the page. `PatientInfoCard` renders: Patient Code, First Name, Last Name, DOB, Insurance Provider, Insurance Plan Code.

6. **Booking page warning UI**: `BookAppointmentPage.tsx` has a patient Select dropdown, form fields, and a submit handler. The submit handler calls `useBookAppointment` (GraphQL mutation) and on success shows a success notification and navigates away. There is no mechanism to display a warning banner -- neither before submission (on patient selection) nor after submission (from response data).

### Incomplete Features

- **Status tag coloring in AppointmentTable**: The status column (line 111-114) only colors CONFIRMED (green) and CANCELLED (red), defaulting to blue. NO_SHOW does not have a distinct color -- it renders as blue like SCHEDULED. This is a minor pre-existing gap but relevant to the feature's UI consistency.

### Behavioral Changes Needed

1. **Booking flow must return warning metadata**: Either the `bookAppointment()` service method return type changes, or the controller/resolver enriches the response with no-show data post-booking. The current contract (`Appointment` entity -> `AppointmentResponse` DTO) must be extended.

2. **Patient data must include no-show count**: Either `PatientSummaryDto` gains a `noShowCount` field, or a separate endpoint/query provides it. The GraphQL `PatientSummary` type must also be extended.

3. **Booking page needs pre-submission warning**: Per clarification Q3, the warning should appear "when staff selects a flagged patient during the booking flow" -- this means the warning must appear on patient selection (before submit), not just in the booking response. This requires a separate query triggered by patient selection, not just response enrichment.

---

## User Journey Impact Assessment

### Booking Flow Warning

| Dimension | Current | After | Assessment |
|-----------|---------|-------|------------|
| Reachability | Appointments > Book New > Select Patient | Same path, warning appears inline | No change |
| Discoverability | N/A (feature doesn't exist) | 8/10 -- inline banner on patient selection is standard pattern | Good |
| Flow Integration | Book form submits directly | Patient selection triggers no-show check, warning displayed before submit | Positive -- adds safety without blocking |

### Patient Detail No-Show Badge

| Dimension | Current | After | Assessment |
|-----------|---------|-------|------------|
| Reachability | Patients > Patient row > Detail page | Same path, badge visible on header or info card | No change |
| Discoverability | N/A (feature doesn't exist) | 8/10 -- badge next to patient name is standard pattern | Good |
| Flow Integration | Patient detail shows demographics + insurance | Adds no-show count as additional context | Positive -- additive, no disruption |

---

## Data Lifecycle Analysis

### Entity: Patient No-Show Count (computed, not stored)

The no-show count is not a stored entity -- it is computed from existing `appointments` table rows where `status = 'NO_SHOW'` grouped by `patient_id`.

| Operation | Backend | UI | Access | Status |
|-----------|---------|-----|--------|--------|
| CREATE | Existing: `updateStatus()` sets NO_SHOW | Existing: "Mark No Show" button in AppointmentTable | Existing: button visible on SCHEDULED/CONFIRMED rows | EXISTING |
| READ (booking) | MISSING: no count query in repository | MISSING: no warning banner component | MISSING: no trigger on patient selection | MISSING |
| READ (patient detail) | MISSING: no count in PatientSummaryDto | MISSING: no badge component | MISSING: not rendered on detail page | MISSING |
| UPDATE | N/A (computed value, no direct update) | N/A | N/A | N/A |
| DELETE | N/A (no-shows are not deleted/reversed) | N/A | N/A | N/A |

**Completeness**: 33% -- CREATE exists (marking no-shows), but both READ paths (booking warning and patient detail) are entirely missing across all three layers.

**Orphaned Operations**: The CREATE operation (marking appointments as NO_SHOW) exists and is functional, but the resulting data is never aggregated or surfaced to users. This is a READ-without-aggregation orphan -- the individual status exists but the aggregate (count per patient) is not computed or displayed anywhere.

**Missing Touchpoints**: Both requested touchpoints (booking flow warning, patient detail badge) are entirely absent.

---

## Integration Point Analysis (New Capabilities)

### 1. No-Show Count Query (Backend)
- **Integration point**: `AppointmentRepository` -- add derived query or `@Query` method
- **Pattern to follow**: Existing `findByStatus()` and `findScheduledBetween()` patterns in same repository
- **Impact**: Low -- additive, no changes to existing queries

### 2. Booking Response Enrichment
- **Integration point**: Two paths -- REST (`AppointmentController.create()`) and GraphQL (`ClinicQueryResolver.createAppointment()`)
- **Key finding**: The frontend booking form uses GraphQL (`useBookAppointment.ts` calls `CREATE_APPOINTMENT_MUTATION`), not REST. The GraphQL mutation returns `Appointment!` type. Enriching the response requires extending the GraphQL `Appointment` type or creating a new response wrapper.
- **Pattern to follow**: Existing `AppointmentResponse` DTO pattern via `ApiMapper`
- **Impact**: Medium -- changes the contract for both REST and GraphQL consumers

### 3. Pre-Submission No-Show Check
- **Integration point**: Need a new query/endpoint to fetch no-show count by patient code, triggered when staff selects a patient in the booking form
- **Options**: (a) New REST endpoint `GET /api/patients/{code}/no-show-count`, (b) Add `noShowCount` field to GraphQL `PatientSummary` type, (c) New dedicated GraphQL query
- **Pattern to follow**: `PatientQueryService.findPatient()` pattern; `usePatientDetail` hook pattern for frontend
- **Impact**: Medium -- new endpoint + new frontend hook + event handler on patient Select

### 4. Patient Detail Page Enhancement
- **Integration point**: `PatientDetailPage.tsx` renders `PatientInfoCard` component
- **Pattern to follow**: Existing tab pattern with `PatientInfoCard` and `InsuranceCard`; Ant Design `Badge` or `Tag` component
- **Impact**: Low -- additive UI change to existing page

### 5. GraphQL Schema Extension
- **Integration point**: `schema.graphqls` -- either add `noShowCount` to `PatientSummary` type or add a new `noShowWarning` field to `Appointment` type
- **Pattern to follow**: Existing field additions are straightforward in the schema
- **Impact**: Low-Medium -- schema changes require updating codegen and any consuming queries

---

## Issues Requiring Decisions

### Critical (Must Decide Before Proceeding)

1. **Warning timing: on patient selection vs. after booking submission**
   - The clarification says "show an inline warning when staff selects a flagged patient during the booking flow." This means the warning must appear BEFORE submission, triggered by the patient dropdown `onChange` event.
   - This requires a separate query to fetch no-show count on patient selection -- not just response enrichment on the booking response.
   - **Options**:
     - (A) **Pre-submission only**: Fetch no-show count when patient is selected in the booking form dropdown. Display warning banner above the form. No changes to booking response.
     - (B) **Both pre-submission and post-submission**: Fetch on patient selection AND include in booking response. The response-level warning serves as confirmation/audit.
     - (C) **Post-submission only**: Show warning after booking is created, in the success response. Simpler but contradicts the clarification.
   - **Recommendation**: Option A -- pre-submission warning matches the clarification ("when staff selects a flagged patient") and is simpler. Post-submission enrichment adds complexity without clear user value since the staff already saw the warning.
   - **Rationale**: The purpose is to inform staff before they commit to the booking, not after.

### Important (Should Decide)

1. **Where to expose no-show count: PatientSummary vs. dedicated endpoint**
   - The no-show count is needed in two places: booking form (on patient selection) and patient detail page.
   - **Options**:
     - (A) **Add `noShowCount` to `PatientSummary` GraphQL type**: Single change, both consumers get it automatically. But this adds a query to every patient fetch (including patient list), potentially impacting performance.
     - (B) **Separate endpoint/query**: `GET /api/patients/{code}/no-show-count` or new GraphQL query `patientNoShowCount(code: String!): Int!`. Fetched only when needed.
     - (C) **Add to `PatientSummary` but compute lazily**: Only populate when specifically requested (e.g., via GraphQL field resolver).
   - **Recommendation**: Option B -- separate endpoint/query. Avoids polluting the patient list with per-patient appointment count queries. The no-show count is a cross-domain concern (appointment data for patient context) and should not be embedded in the core patient DTO.
   - **Default**: Option B
   - **Rationale**: Performance and separation of concerns. Patient list fetches all patients -- adding a count subquery per patient would be an N+1 risk.

2. **No-show threshold configurability**
   - The threshold is 3, confirmed in clarifications. Should it be hardcoded or configurable?
   - **Options**:
     - (A) **Hardcoded constant**: Simple, matches the requirement ("after 3 no-shows").
     - (B) **Configurable via `application.properties`**: e.g., `clinic.noshow.alert-threshold=3`. More flexible for future changes.
   - **Recommendation**: Option B -- configurable via application properties.
   - **Default**: Option B
   - **Rationale**: Minimal extra effort, follows existing Spring Boot configuration patterns, avoids a code change if the clinic wants to adjust the threshold.

3. **NO_SHOW status tag color in AppointmentTable**
   - Currently NO_SHOW renders as blue (same as SCHEDULED). Should this be fixed as part of this feature?
   - **Options**:
     - (A) **Fix in scope**: Add orange/warning color for NO_SHOW status tag. Natural fit since we're working on no-show visibility.
     - (B) **Out of scope**: Leave as-is, track separately.
   - **Recommendation**: Option A -- minimal effort (one line change), directly related to the feature's goal of making no-show information more visible.
   - **Default**: Option A
   - **Rationale**: Three-character change in the status color mapping; improves no-show visibility which is the core purpose of this task.

---

## Recommendations

1. **Compute no-show count dynamically** rather than caching on the Patient entity. The count query (`SELECT COUNT(*) FROM appointments WHERE patient_id = ? AND status = 'NO_SHOW'`) is fast with an index on `(patient_id, status)`. This avoids schema migration and denormalization risks.

2. **Add a database index** on `appointments(patient_id, status)` via V11 migration. This supports the count query and any future patient-by-status lookups. This is the only migration needed.

3. **Use a new `usePatientNoShowCount` hook** in the frontend, triggered by the booking form's patient Select `onChange`. This follows the existing custom hook pattern (`usePatientDetail`, `useBookAppointment`).

4. **Extend the GraphQL schema** to add a `patientNoShowCount(code: String!): Int!` query rather than modifying `PatientSummary`. This keeps the change isolated.

5. **Establish appointment test coverage** as part of this feature. Write unit tests for the no-show count query and the threshold check logic. This addresses the critical testing gap identified in codebase analysis.

---

## Risk Assessment

- **Complexity Risk**: Low. The core logic is a count query + threshold comparison. The main complexity is wiring it through two UI touchpoints (booking form, patient detail).
- **Integration Risk**: Medium. The booking form uses GraphQL, so changes must flow through the GraphQL schema, resolver, and frontend mutation/query. The dual API surface (REST + GraphQL) means both must stay consistent if the REST controller is also extended.
- **Regression Risk**: Low-Medium. No existing appointment tests exist, so there is no safety net. However, the changes are additive -- existing booking behavior is unchanged (no blocking, no new validation). The risk is limited to the new code paths.
- **Performance Risk**: Low. A `COUNT(*)` query with a composite index is fast. The query is triggered per-patient-selection (not per-page-load), so frequency is low.
