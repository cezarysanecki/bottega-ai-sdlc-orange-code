# Reality Check: Patient No-Show Tracking & Staff Alerts

**Date**: 2026-03-25
**Status**: READY -- Implementation works for its intended purpose
**Deployment Decision**: GO

---

## Reality vs Claims

All 20 implementation plan steps are marked complete. The claims are substantiated by evidence.

### Verification Question 1: Does the backend actually count NO_SHOW appointments per patient?

**Claim**: Backend exposes `patientNoShowCount` GraphQL query using a dynamic COUNT on the appointments table.

**Reality**: YES -- verified.

**Evidence**:
- `AppointmentRepository.java` line 41: `long countByPatientIdAndStatus(Long patientId, AppointmentStatus status)` -- Spring Data derived query, correct.
- `AppointmentService.java` lines 62-70: `getNoShowCount()` resolves patient by code, queries the count, compares against threshold using `>=`. Annotated `@Transactional(readOnly = true)`.
- `ClinicQueryResolver.java` line 91: `@QueryMapping public NoShowInfo patientNoShowCount(@Argument String code)` delegates to service.
- `schema.graphqls` line 11: `patientNoShowCount(code: String!): NoShowInfo!` and lines 115-119: `NoShowInfo` type with `patientCode`, `noShowCount`, `aboveThreshold` fields.
- Backend unit tests (6/6 passed): covers above-threshold, below-threshold, equals-threshold, zero count, patient resolution delegation, and unknown patient code.
- Backend integration tests (4/4 passed): repository count with mixed statuses, zero no-shows, patient isolation, and full GraphQL stack end-to-end.

### Verification Question 2: Does the booking page show a warning for patients with 3+ no-shows?

**Claim**: `BookAppointmentPage` shows an orange warning Alert below the patient Select when the patient has `>= 3` no-shows.

**Reality**: YES -- verified.

**Evidence**:
- `BookAppointmentPage.tsx` line 22: `useState` for `selectedPatientCode`, line 23: `usePatientNoShowCount(selectedPatientCode ?? '')`.
- Line 92: `onChange` handler on patient Select sets state. `allowClear` is present (line 82).
- Lines 96-103: Conditional `Alert type="warning" showIcon` with message template including the exact count.
- Alert is between patient Form.Item and provider Form.Item per spec.
- Warning does NOT block form submission -- it is purely informational.
- When patient is cleared (`onChange` gets `undefined`), the hook receives `''`, `enabled: !!''` is `false`, query does not fire, defaults return `aboveThreshold: false`, warning disappears.
- Frontend test "should render warning Alert when hook returns aboveThreshold: true" PASSED.
- Frontend test "should not render warning Alert when hook returns aboveThreshold: false" PASSED.
- Frontend test "should not show warning when no patient is selected (deselection)" PASSED.

### Verification Question 3: Does the patient detail page show the no-show count badge?

**Claim**: `PatientDetailPage` shows an orange Tag next to the patient name when count > 0.

**Reality**: YES -- verified.

**Evidence**:
- `PatientDetailPage.tsx` line 5: imports `usePatientNoShowCount`, line 15: calls hook with patient code.
- Lines 61-64: Flex row wrapping Title and conditional `Tag color="orange"` showing `"{count} No-Shows"`. Hidden when `noShowCount` is 0.
- Frontend test "should render orange Tag with count when noShowCount > 0" PASSED.
- Frontend test "should not render Tag when noShowCount is exactly 0" PASSED.

### Verification Question 4: Is the NO_SHOW tag color fixed to orange?

**Claim**: `AppointmentTable` maps `NO_SHOW` status to orange.

**Reality**: YES -- verified.

**Evidence**:
- `AppointmentTable.tsx` line 112: `const color = status === 'CONFIRMED' ? 'green' : status === 'CANCELLED' ? 'red' : status === 'NO_SHOW' ? 'orange' : 'blue';`
- This matches the `getStatusColor()` mapping in `AppointmentDetailPage.tsx` for consistency.
- Frontend test "should render NO_SHOW status tag in orange color" PASSED -- verifies `ant-tag-orange` class is present.

### Verification Question 5: Is the threshold configurable?

**Claim**: Threshold stored as `clinic.noshow.alert-threshold: 3` in `application.yaml` and injected via `@Value` with a default of 3.

**Reality**: YES -- verified.

**Evidence**:
- `application.yaml` lines 32-33: `noshow:` / `alert-threshold: 3` nested under `clinic:`.
- `AppointmentService.java` line 51: `@Value("${clinic.noshow.alert-threshold:3}") int noShowAlertThreshold` in constructor.
- Service uses `count >= noShowAlertThreshold` (line 69) for threshold comparison.
- Unit test `shouldReturnAboveThresholdTrueWhenCountEqualsThreshold` verifies boundary at exactly 3.

### Verification Question 6: Do tests verify these behaviors?

**Claim**: 14-22 tests covering the feature.

**Reality**: YES -- 18 tests total, all passing.

**Evidence**:
- Backend unit tests: 6 passed (AppointmentServiceNoShowTest)
- Backend integration tests: 4 passed (3 in AppointmentNoShowCountIT + 1 in NoShowGraphQLIT)
- Frontend tests: 8 passed (2 in usePatientNoShowCount.test.tsx + 6 in noShowFeature.test.tsx)
- Total: 18 tests, 0 failures, 0 errors

---

## Test Execution Results

| Suite | Tests | Result |
|-------|-------|--------|
| AppointmentServiceNoShowTest (unit) | 6 | All passed |
| AppointmentNoShowCountIT (integration) | 3 | All passed |
| NoShowGraphQLIT (integration) | 1 | All passed |
| usePatientNoShowCount.test.tsx (unit) | 2 | All passed |
| noShowFeature.test.tsx (component) | 6 | All passed |
| **Total** | **18** | **All passed** |

Frontend lint: 0 errors, 2 pre-existing warnings (both `@typescript-eslint/no-explicit-any` which is configured as warn per project standards).

Frontend build: Succeeds without type errors.

---

## Functional Completeness Assessment

| Success Criterion (from spec) | Status | Evidence |
|-------------------------------|--------|----------|
| 1. Warning shown for >= 3 no-shows | Verified | Test + code review |
| 2. No warning for < 3 no-shows | Verified | Test + code review |
| 3. Warning clears on deselection | Verified | Test + code review |
| 4. Warning does not block submission | Verified | Code review -- Alert is outside Form.Item, no form validation tied to it |
| 5. Patient detail Tag shown when count > 0 | Verified | Test + code review |
| 6. Patient detail Tag hidden when count = 0 | Verified | Test + code review |
| 7. NO_SHOW tag renders orange | Verified | Test + code review |
| 8. Threshold configurable via application.yaml | Verified | Config file + @Value annotation |
| 9. GraphQL query returns correct data | Verified | Integration test (full HTTP stack) |
| 10. V11 migration applies cleanly | Verified | Integration tests start successfully with migration applied |

**Completeness**: 10/10 success criteria met.

---

## Gaps Identified

### No Critical or High Gaps

The implementation matches the specification on all functional requirements.

### Medium Severity

**M-1: Hook parameter type accepts string instead of string | undefined**
- **Claim**: Hook handles deselection gracefully.
- **Reality**: It works, but the calling code uses `selectedPatientCode ?? ''` to coerce `undefined` to empty string. The `enabled: !!patientCode` guard catches this because `!!''` is `false`. This is functionally correct but relies on an implicit convention.
- **Impact**: None today. Fragile only if someone refactors the hook's enabled guard without understanding the empty-string convention.
- **Severity**: Medium (code clarity, not functional)

### Low Severity

**L-1: NoShowGraphQLIT lacks cleanup -- test data accumulates**
- **Claim**: Integration test verifies full stack.
- **Reality**: True, but the test uses `RANDOM_PORT` without `@Transactional` or `@AfterEach` cleanup. Since there is only one test method, this works, but data persists in the embedded database for the remainder of the suite run.
- **Impact**: Low -- could cause flaky tests if another test makes assumptions about appointment counts in the embedded database.

**L-2: `console.error` in production hook code**
- **Location**: `usePatientNoShowCount.ts` line 46
- **Reality**: The hook logs errors to console on every render cycle when a query fails (React re-renders may trigger this repeatedly until the error is handled by React Query's retry/stale logic, but `retry: false` mitigates this). This is the specified graceful degradation behavior. Acceptable for a demo platform.

---

## Integration Points

| Integration | Status | Evidence |
|-------------|--------|---------|
| GraphQL schema to resolver | Working | Integration test passes full HTTP stack |
| Resolver to service | Working | Constructor injection, verified by unit + integration tests |
| Service to repository | Working | Derived query method, verified by unit + integration tests |
| Repository to database | Working | V11 index migration applies, count query correct |
| Frontend hook to GraphQL | Working | Hook uses graphqlClient, query structure matches schema |
| Hook to BookAppointmentPage | Working | State management via onChange, conditional rendering |
| Hook to PatientDetailPage | Working | Direct call with route param |
| AppointmentTable color mapping | Working | Single ternary addition, test verifies CSS class |

No integration issues found.

---

## Cross-Verification with Other Reports

| Report | Status | Key Finding | Aligned? |
|--------|--------|-------------|----------|
| Spec Audit | Pre-implementation | 3 High, 4 Medium findings on spec quality | All addressed in implementation plan |
| Pragmatic Review | Appropriate complexity | 0 Critical, 1 Medium (hook param type) | Confirmed -- M-1 above |
| Code Review | Warning | 1 Critical (pre-existing JWT secret), 5 Warnings | JWT secret is pre-existing, not introduced by this feature |
| Production Readiness | GO WITH MITIGATIONS | 72% readiness, 0 blockers, 7 concerns | All concerns are pre-existing platform issues, not feature-specific |

---

## Pragmatic Action Plan

No critical or high-priority actions required for this feature. The following are optional improvements:

| # | Task | Priority | Effort |
|---|------|----------|--------|
| 1 | Change hook param type to `string \| undefined` and pass `selectedPatientCode` directly | Medium | 5 min |
| 2 | Add `@AfterEach` cleanup to NoShowGraphQLIT | Low | 10 min |
| 3 | Consider replacing `console.error` with a proper logging utility if one is adopted project-wide | Low | 5 min |

---

## Deployment Decision

**GO**

This implementation solves the stated business problem: clinic staff are alerted when a patient with 3+ no-shows books a new appointment. The patient detail page provides at-a-glance no-show history. The NO_SHOW status tag is consistently orange across views.

All 10 success criteria are met. All 18 tests pass. The frontend builds without errors. The code follows project conventions. No functional gaps exist between what was specified and what was built.

The concerns raised by other verification reports (JWT secret, GraphQL authentication, rate limiting) are all pre-existing platform-level issues that predate this feature and are not introduced or worsened by it.
