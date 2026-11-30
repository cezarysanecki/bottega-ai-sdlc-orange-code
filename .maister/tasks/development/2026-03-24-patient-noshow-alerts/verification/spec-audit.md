# Specification Audit: Patient No-Show Tracking & Staff Alerts

**Date**: 2026-03-24
**Specification**: `.maister/tasks/development/2026-03-24-patient-noshow-alerts/implementation/spec.md`
**Status**: Pre-implementation audit (no implementation exists yet)

---

## Summary

**Compliance Status**: N/A (pre-implementation -- this audit evaluates specification quality, not implementation compliance)

**Overall Assessment**: The specification is well-structured and mostly complete. It provides clear requirements, data flow diagrams, testing guidance, and standards compliance notes. However, it contains several **incorrect file path references**, one **minor inconsistency with the requirements document**, and a few **ambiguities** that should be resolved before implementation begins.

**Finding Count**: 3 High, 4 Medium, 2 Low

---

## Critical Issues

None.

---

## Important Gaps (High)

### Finding 1: Incorrect frontend file paths throughout the specification

**Spec Reference**: Reusable Components table (spec lines 48-51) and Visual Design section (spec lines 33-34)

**Evidence**:
The spec consistently references files using a `pages/` subdirectory structure that does not exist in the codebase:
- Spec says: `frontend/.../appointments/BookAppointmentPage.tsx` (implying a pages subdirectory)
- Actual path: `frontend/med-frontend/src/features/appointments/BookAppointmentPage.tsx` (directly in the feature directory)
- Spec says: `frontend/.../patients/PatientDetailPage.tsx`
- Actual path: `frontend/med-frontend/src/features/patients/PatientDetailPage.tsx`
- Spec says: `frontend/.../appointments/AppointmentDetailPage.tsx`
- Actual path: `frontend/med-frontend/src/features/appointments/AppointmentDetailPage.tsx`
- Spec says: `frontend/.../billing/PaymentModal.tsx`
- Actual path: `frontend/med-frontend/src/features/billing/PaymentModal.tsx`

The `...` ellipsis notation is acceptable shorthand, but the UI mockups document references specific line numbers based on these paths (e.g., "line 76-87 of BookAppointmentPage.tsx", "line 59-61 of PatientDetailPage.tsx"). These line number references are accurate for the actual files. The issue is that a developer following the paths literally with `pages/` subdirectories would not find the files.

**Category**: Incorrect

**Severity**: High -- Incorrect file paths will confuse the implementer. If an implementer creates files in the wrong location, it breaks the project's feature-based directory structure.

**Recommendation**: Replace all file paths in the spec with fully qualified paths. The spec should use the actual feature-based flat structure (e.g., `frontend/med-frontend/src/features/appointments/BookAppointmentPage.tsx`). None of the referenced frontend components live in a `pages/` subdirectory.

---

### Finding 2: Incorrect line number reference for AppointmentTable status color mapping

**Spec Reference**: Section "NO_SHOW tag color fix" (spec line 34) states "Single line change in status-to-color ternary in `AppointmentTable.tsx` line 112"

**Evidence**:
Verified `AppointmentTable.tsx` at the actual path. The status color ternary is indeed on **line 112**:
```
const color = status === 'CONFIRMED' ? 'green' : status === 'CANCELLED' ? 'red' : 'blue';
```
This line number is **correct**. However, the spec also says "NO_SHOW tag: Single line change in status-to-color ternary in `AppointmentTable.tsx` line 112" which is accurate.

The AppointmentDetailPage `getStatusColor()` function is on **lines 32-45** (not "lines 32-45" as stated). This reference is **correct**.

The PatientDetailPage Title is on **lines 59-61**. This reference is **correct**.

The AppointmentDetailPage flex row pattern is on **lines 59-62**. This reference is **correct**.

**After re-verification**: The line number references are actually accurate. Downgrading this from a finding.

---

### Finding 2 (revised): Inconsistency between requirements and spec on warning dismissal behavior

**Spec Reference**: Core Requirement 2 (spec line 17) states the warning "disappears when the patient is deselected."

**Requirements Reference**: FR-2 (requirements.md line 36) states the warning "stays visible until patient is deselected or form is submitted."

**Evidence**:
The requirements document says the warning persists until either (a) the patient is deselected OR (b) the form is submitted. The spec only mentions the deselection case. After form submission, `BookAppointmentPage.tsx` (line 36) navigates away (`navigate('/appointments')`), so the warning would naturally disappear. However, if the submission fails (catch block, line 37-39), the user stays on the page. The requirements imply the warning should disappear on submission attempt; the spec is silent on this edge case.

Additionally, the spec says the warning is "persistent (not dismissible)" while the requirements say "persistent (not dismissible), stays visible until patient is deselected or form is submitted." These are compatible but the spec omits the "form is submitted" trigger.

**Category**: Ambiguous

**Severity**: High -- The behavior after a failed submission attempt is unspecified. If submission fails and the same patient remains selected, should the warning still show? (Logically yes, since the patient is still selected, but this should be explicit.)

**Recommendation**: Clarify in the spec: "The warning remains visible as long as the flagged patient is selected. It disappears when the patient is deselected or when the user navigates away (including after successful submission). On failed submission, the warning remains because the patient is still selected." This covers all edge cases.

---

### Finding 3: Spec claims `application.yaml` but threshold property does not exist yet

**Spec Reference**: Core Requirement 5 (spec line 23) and Reusable Components table (spec line 46)

**Evidence**:
The spec says to add `clinic.noshow.alert-threshold: 3` to `application.yaml`. Verified `backend/src/main/resources/application.yaml` -- this property does not exist (confirmed, as expected for a pre-implementation audit). The spec correctly identifies this as something to add.

However, the requirements document (line 49) says `application.properties` while the spec (line 23) says `application.yaml`. The actual project uses `application.yaml` (YAML format), so the spec is correct and the requirements document is slightly wrong.

Additionally, the `@Value` annotation with default (`@Value("${clinic.noshow.alert-threshold:3}")`) is a valid approach. But there is no mention of whether the `demo` and `test` Spring profiles should also have this property set. Given that the demo profile uses embedded PostgreSQL and is the primary development profile, the threshold should work in all profiles.

**Category**: Ambiguous

**Severity**: High -- The requirements say `application.properties` but the project uses YAML. This is already correctly resolved in the spec, but implementation should also consider whether profile-specific YAML files need updating.

**Recommendation**: Explicitly state that the `@Value` default of 3 is sufficient and no profile-specific overrides are needed. This prevents the implementer from wondering whether to add entries to `application-demo.yaml` or `application-test.yaml`.

---

## Medium Discrepancies

### Finding 4: NoShowInfo GraphQL type field naming inconsistency with requirements

**Spec Reference**: Section "GraphQL approach" (spec line 91) defines `NoShowInfo` with fields: `patientCode: String!`, `noShowCount: Int!`, `aboveThreshold: Boolean!`

**Requirements Reference**: FR-1 (requirements.md line 30) specifies the return as `{ patientCode, noShowCount, isAboveThreshold }`

**Evidence**:
The requirements use `isAboveThreshold` (with "is" prefix, Java boolean naming convention) while the spec uses `aboveThreshold` (without "is" prefix, more common in GraphQL). Both are valid, but this inconsistency between documents could confuse an implementer who reads both.

**Category**: Inconsistent (between documents)

**Severity**: Medium -- The spec should be authoritative, but the naming discrepancy may cause confusion if someone references the requirements document.

**Recommendation**: Pick one and align both documents. GraphQL convention typically avoids "is" prefixes, so `aboveThreshold` (as in the spec) is the better choice. Note this as an intentional deviation from the requirements naming.

---

### Finding 5: Spec does not specify error/loading states for the new usePatientNoShowCount hook

**Spec Reference**: Core Requirement 2 (spec line 17) and Core Requirement 3 (spec line 19) describe the happy path but do not address what happens when the GraphQL query fails or is loading.

**Evidence**:
The `usePatientDetail` hook (the pattern template referenced in spec line 48) returns `{ data, isLoading, error }` from React Query. The spec's data flow diagrams only show the happy path (count returned -> render Alert/Tag). No guidance is provided for:
- What to show while the no-show count is loading (e.g., should the booking form be usable before the count returns?)
- What to show if the GraphQL query fails (e.g., should a fallback "unable to check no-show history" message appear?)
- Whether the patient detail badge should show a loading spinner while fetching

The standards compliance section (spec line 109) mentions "loading/error state handling" as a requirement from `standards/frontend/components.md`, but the spec itself does not specify the behavior.

**Category**: Incomplete

**Severity**: Medium -- Without guidance, the implementer may silently swallow errors (no warning shown on failure) or block the form (spinner while loading). Both have UX implications.

**Recommendation**: Add explicit guidance: "While loading, no warning is shown (do not block the form). On error, silently degrade (no warning shown) -- logging the error to console is sufficient. The booking flow should never be blocked by a failure in the no-show check."

---

### Finding 6: Patient Select onChange handler -- Ant Design Form.Item integration nuance

**Spec Reference**: Technical Approach section (spec line 72) says "Patient Select onChange -> set patientCode state"

**Evidence**:
In `BookAppointmentPage.tsx`, the patient `Select` is wrapped in a `Form.Item` with `name="patientCode"`. When using Ant Design's `Form.Item`, the component's value is managed by the form instance, not by local state. The spec says to "set patientCode state" which implies adding a `useState` hook. However, the correct approach with Ant Design forms is either:
1. Add an `onChange` prop to the `Select` that sets local state AND lets the form manage the value, or
2. Use `form.getFieldValue('patientCode')` reactively.

The current code (line 76-87) does not have an `onChange` handler on the patient Select. Adding one is straightforward, but the spec's phrasing "set patientCode state" might lead an implementer to lift the value out of the form, creating a dual-source-of-truth issue.

**Category**: Ambiguous

**Severity**: Medium -- An implementer unfamiliar with Ant Design Form could introduce bugs by managing the patient code in both form state and React state simultaneously.

**Recommendation**: Clarify: "Add an `onChange` handler to the patient Select component that updates a local `selectedPatientCode` state variable. The form still manages the field value for submission; the local state is only used to trigger the `usePatientNoShowCount` hook. Include an `allowClear` prop and handle the clear case (set `selectedPatientCode` to `undefined`/`null`)."

---

### Finding 7: Missing specification for the graphqlClient import path

**Spec Reference**: Reusable Components table (spec line 55) references `frontend/.../shared/api/graphql/client.ts`

**Evidence**:
The actual path is `frontend/med-frontend/src/shared/api/graphql/client.ts`. The `usePatientDetail` hook (the pattern template) imports it as:
```typescript
import { graphqlClient } from '../../../shared/api/graphql/client';
```
The spec correctly identifies this file exists but the path uses ellipsis. This is consistent with the path convention used elsewhere in the spec. Since the `usePatientNoShowCount` hook will live in `frontend/med-frontend/src/features/patients/hooks/` (same location as `usePatientDetail`), the relative import path will be the same.

However, the spec does not explicitly state where the new `usePatientNoShowCount` hook file should be created. It says it "follows `usePatientDetail` pattern" but the hook is used by both `BookAppointmentPage` (appointments feature) and `PatientDetailPage` (patients feature). Placing it in `patients/hooks/` makes sense since it's patient-scoped data, but this crosses feature boundaries (the appointments feature would import from patients).

**Category**: Ambiguous

**Severity**: Medium -- Without an explicit file location, the implementer might place the hook in the wrong feature directory.

**Recommendation**: Explicitly state: "Create `usePatientNoShowCount.ts` in `frontend/med-frontend/src/features/patients/hooks/` alongside `usePatientDetail.ts`. The appointments feature (`BookAppointmentPage`) will import it via a relative path crossing feature boundaries, which is acceptable for cross-domain data hooks."

---

## Minor Discrepancies (Low)

### Finding 8: PaymentModal uses Alert type="error", not type="warning"

**Spec Reference**: Reusable Components table (spec line 53) says PaymentModal is a "Pattern reference for conditional Alert with `showIcon` and margin styling"

**Evidence**:
`PaymentModal.tsx` line 63:
```typescript
<Alert message={validationError} type="error" showIcon style={{ marginBottom: 16 }} />
```
The spec correctly identifies this as a pattern reference. The UI mockups document (line 287) notes: "This is the first `type='warning'` usage in the app. All current uses are `type='error'`." This is accurate and transparent. The pattern is structurally identical; only the `type` prop differs.

**Category**: Not an issue (correctly documented)

**Severity**: Low -- No action needed; the spec and mockups correctly note this distinction.

---

### Finding 9: Codebase analysis document contains outdated/incorrect recommendations

**Spec Reference**: N/A (this is about the analysis artifact, not the spec itself)

**Evidence**:
The codebase analysis (`analysis/codebase-analysis.md`) recommends enriching the booking response with no-show warning data and pushing alerts through the ReminderQueue/notification bell. The spec correctly rejected these approaches in favor of a pre-submission GraphQL query (which is the right decision per the requirements). However, the codebase analysis document still contains these outdated recommendations without a note that they were superseded.

**Category**: Extra (in analysis, not in spec)

**Severity**: Low -- The spec is authoritative and correct. The analysis document is a historical artifact. However, an implementer reading the analysis might be confused by contradictory guidance.

**Recommendation**: No action needed for the spec. Optionally add a note to the analysis document marking it as superseded by the spec.

---

## Clarification Needed

### Q1: Warning behavior on form submission failure

As described in Finding 2, the spec does not specify whether the warning should remain visible after a failed form submission. The current BookAppointmentPage stays on the same page after failure (line 37-39). Since the patient remains selected, the warning should logically remain visible, but this should be explicitly stated.

### Q2: Hook file location

As described in Finding 7, the spec does not explicitly state where the `usePatientNoShowCount.ts` file should be created. Should it go in `patients/hooks/` (alongside `usePatientDetail.ts`) or in a shared location?

### Q3: Query key structure for noShowCount

The spec (line 47) suggests adding `noShowCount: (code: string) => [...]` to the `patients` key factory in `queryKeys.ts`. The exact key structure is not specified. Following the existing pattern, it should be:
```typescript
noShowCount: (code: string) => [...queryKeys.patients.all, 'noShowCount', code] as const,
```
Please confirm this is the intended structure, or whether it should nest under the patient detail key.

---

## Extra Features

None. The spec does not specify anything beyond what the requirements document calls for.

---

## Specification Quality Assessment

### Strengths
- Clear user stories with concrete acceptance criteria (Success Criteria section, 10 items)
- Well-defined data flow diagrams for both booking and patient detail paths
- Comprehensive reusable components table with file paths and integration strategy
- Explicit out-of-scope list preventing scope creep
- Standards compliance section mapping each requirement to a specific coding standard
- Testing approach is pragmatic and specific

### Weaknesses
- File paths use inconsistent notation (some with `...` ellipsis, some implying wrong subdirectory structure)
- Error/loading states not specified for the new UI elements
- Minor inconsistency between requirements document field naming (`isAboveThreshold`) and spec (`aboveThreshold`)
- Missing explicit file location for the new hook

---

## Recommendations

1. **Fix file paths** (Finding 1): Replace all frontend file paths with fully qualified paths matching the actual codebase structure. Remove any implied `pages/` subdirectory references.

2. **Clarify warning lifecycle** (Finding 2): Add explicit language about warning behavior during loading, on error, and after failed submission.

3. **Add error/loading guidance** (Finding 5): Specify that the no-show check should degrade gracefully -- never block the booking flow or the patient detail page.

4. **Specify hook file location** (Finding 7): Explicitly state the file should be created at `frontend/med-frontend/src/features/patients/hooks/usePatientNoShowCount.ts`.

5. **Clarify onChange integration** (Finding 6): Be explicit about using local state alongside Ant Design form state to trigger the hook, and mention the `allowClear` handling.

6. **Align field naming** (Finding 4): Choose `aboveThreshold` (spec) or `isAboveThreshold` (requirements) and update both documents.

7. **Note profile configuration** (Finding 3): State explicitly that the `@Value` default is sufficient and no profile-specific YAML changes are needed.
