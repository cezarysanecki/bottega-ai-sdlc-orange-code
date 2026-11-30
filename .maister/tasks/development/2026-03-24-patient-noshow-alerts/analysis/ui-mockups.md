# UI Mockups: Patient No-Show Tracking & Staff Alerts

**Generated**: 2026-03-24
**Task Path**: `.maister/tasks/development/2026-03-24-patient-noshow-alerts`
**Feature Type**: Enhancement (3 touchpoints across existing pages)

## Overview

### UI Requirements
- Warning Alert on BookAppointmentPage when a selected patient has >= 3 no-shows
- No-show count Badge/Tag on PatientDetailPage next to patient name
- NO_SHOW status Tag color fix from blue to orange in AppointmentTable

### Integration Strategy
**Decision**: All three changes are additive enhancements to existing pages using existing Ant Design components (Alert, Tag, Badge). No new pages, routes, or navigation items required.
**Rationale**: The changes surface data that already exists (appointment NO_SHOW status) at the points where staff make decisions (booking) and review patient history (detail page). Inline placement at existing interaction points maximizes discoverability without disrupting workflows.

## Existing Layout Analysis

### Application Structure

Pages use a consistent pattern: `Space direction="vertical"` wrapping a back-button, a `Title`, and content cards/tabs. Forms live inside `Card` components with `Form layout="vertical"`. Tables use `Tag` for status coloring. Error states use `Alert type="error"`.

**Key Components**:
- Layout: `Space`, `Card`, `Tabs` -- standard Ant Design, no custom layout wrappers
- Navigation: React Router links, back-buttons with `ArrowLeftOutlined`
- UI Components: `Alert`, `Tag`, `Badge`, `Select`, `Form`, `Table`, `Descriptions`

### Identified Patterns

- **Inline Alert pattern** (PaymentModal): `Alert` with `showIcon` and `style={{ marginBottom: 16 }}` placed conditionally above form content. Used for validation warnings.
- **Status Tag pattern** (AppointmentTable, AppointmentDetailPage): `Tag color={color}` with status-to-color mapping. AppointmentDetailPage already maps NO_SHOW to orange; AppointmentTable does not.
- **Title + metadata pattern** (AppointmentDetailPage): Title row uses `display: flex; justifyContent: space-between; alignItems: center` to place a Tag next to the page title.
- **Badge pattern** (NotificationBell): `Badge count={n}` wrapping a button. Used for numeric indicators.
- **Custom hook pattern**: Each data fetch has a dedicated hook (e.g., `usePatientDetail`, `useBookAppointment`). New data fetches follow this pattern.

## Mockups

### Mockup 1: BookAppointmentPage -- No-Show Warning Alert

**Context**: Staff selects a patient in the booking form. If that patient has >= 3 no-shows, a warning Alert appears below the patient Select field, before the rest of the form. The alert is informational and does not block submission.

**Trigger**: Patient Select `onChange` fires `usePatientNoShowCount(patientCode)` query.

```
BEFORE (current):
┌──────────────────────────────────────────────────────────────┐
│  <- Back to Appointments                                     │
│  Book New Appointment                                        │
│                                                              │
│  ┌─ Card ──────────────────────────────────────────────────┐ │
│  │  Patient *                                              │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ Select patient              [v]  │                   │ │
│  │  └──────────────────────────────────┘                   │ │
│  │                                                         │ │
│  │  Provider *                                             │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ Select provider             [v]  │                   │ │
│  │  └──────────────────────────────────┘                   │ │
│  │  ...                                                    │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘

AFTER (with no-show warning):
┌──────────────────────────────────────────────────────────────┐
│  <- Back to Appointments                                     │
│  Book New Appointment                                        │
│                                                              │
│  ┌─ Card ──────────────────────────────────────────────────┐ │
│  │  Patient *                                              │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ John Smith (PAT-001)        [v]  │  <-- EXISTING     │ │
│  │  └──────────────────────────────────┘                   │ │
│  │                                                         │ │
│  │  ┌─ Alert type="warning" ─────────────────────────────┐ │ │
│  │  │ /!\ This patient has 5 no-shows on record.         │ │ │
│  │  │     Please confirm booking.                        │ │ │
│  │  └────────────────────────────────────────────────────┘ │ │
│  │  ^^ NEW: Conditional Alert, only when noShowCount >= 3  │ │
│  │                                                         │ │
│  │  Provider *                                             │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ Select provider             [v]  │                   │ │
│  │  └──────────────────────────────────┘                   │ │
│  │                                                         │ │
│  │  Appointment Type                                       │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ Checkup                     [v]  │                   │ │
│  │  └──────────────────────────────────┘                   │ │
│  │                                                         │ │
│  │  Date & Time *                                          │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ 2026-03-24 09:00 ~ 09:30       │                   │ │
│  │  └──────────────────────────────────┘                   │ │
│  │                                                         │ │
│  │  Room (Optional)                                        │ │
│  │  ┌──────────────────────────────────┐                   │ │
│  │  │ Select room                 [v]  │                   │ │
│  │  └──────────────────────────────────┘                   │ │
│  │                                                         │ │
│  │  [ Book Appointment ]  [ Cancel ]    <-- NOT BLOCKED    │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

**Integration Points**:
- EXISTING: Patient `Select` component (line 76-87 of BookAppointmentPage.tsx)
- NEW: `onChange` handler on patient Select triggers `usePatientNoShowCount` hook
- NEW: Conditional `Alert` rendered between patient Form.Item and provider Form.Item
- EXISTING: `Alert` component already imported in many pages; follows PaymentModal inline Alert pattern

**Component Reuse**:
- `Alert` from `antd` -- type="warning", showIcon, style={{ marginBottom: 16 }}
- Matches existing pattern in `PaymentModal.tsx` (line 62-64)
- New hook `usePatientNoShowCount` follows `usePatientDetail` hook pattern

**Interaction Flow**:
```
  User selects patient       No-show count
  in Select dropdown    -->  query fires
        |                        |
        v                        v
  Patient code set         Count returned
  in form state            from API
        |                        |
        └────────┬───────────────┘
                 v
         count >= threshold?
          /            \
        YES             NO
         |               |
         v               v
  Show Alert         No Alert
  (warning)          (normal flow)
         |               |
         └───────┬───────┘
                 v
         User continues
         filling form
         (not blocked)
```

### Mockup 2: PatientDetailPage -- No-Show Count Badge

**Context**: When viewing a patient with no-show history (count > 0), an orange Tag appears next to the patient name in the page title. This provides at-a-glance context about patient reliability.

```
BEFORE (current):
┌──────────────────────────────────────────────────────────────┐
│  <- Back to Patients                                         │
│                                                              │
│  John Smith                                                  │
│                                                              │
│  ┌─ Tabs ────────────────────────────────────────────────┐   │
│  │ [Demographics]  [Insurance]                           │   │
│  │                                                       │   │
│  │ ┌─ Card: Patient Information ───────────────────────┐ │   │
│  │ │ Patient Code   │ PAT-001                          │ │   │
│  │ │ First Name     │ John                             │ │   │
│  │ │ Last Name      │ Smith                            │ │   │
│  │ │ Date of Birth  │ 1990-01-15                       │ │   │
│  │ │ Insurance Prov │ BlueCross                        │ │   │
│  │ │ Insurance Plan │ BC-PREMIUM                       │ │   │
│  │ └────────────────────────────────────────────────────┘ │   │
│  └───────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘

AFTER (with no-show badge, count > 0):
┌──────────────────────────────────────────────────────────────┐
│  <- Back to Patients                                         │
│                                                              │
│  John Smith  [5 No-Shows]   <-- NEW: Tag color="orange"      │
│                                  Only shown when count > 0   │
│                                                              │
│  ┌─ Tabs ────────────────────────────────────────────────┐   │
│  │ [Demographics]  [Insurance]                           │   │
│  │                                                       │   │
│  │ ┌─ Card: Patient Information ───────────────────────┐ │   │
│  │ │ Patient Code   │ PAT-001                          │ │   │
│  │ │ First Name     │ John                             │ │   │
│  │ │ Last Name      │ Smith                            │ │   │
│  │ │ Date of Birth  │ 1990-01-15                       │ │   │
│  │ │ Insurance Prov │ BlueCross                        │ │   │
│  │ │ Insurance Plan │ BC-PREMIUM                       │ │   │
│  │ └────────────────────────────────────────────────────┘ │   │
│  └───────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘

AFTER (no no-shows, count = 0):
┌──────────────────────────────────────────────────────────────┐
│  <- Back to Patients                                         │
│                                                              │
│  John Smith                  <-- No badge (count = 0)        │
│                                                              │
│  ┌─ Tabs ─────────────────...                                │
```

**Integration Points**:
- MODIFIED: `Title` element (line 59-61 of PatientDetailPage.tsx) wraps in a flex row
- NEW: Conditional `Tag` next to patient name
- NEW: `usePatientNoShowCount` hook called with `patient.patientCode`

**Component Reuse**:
- `Tag` from `antd` -- color="orange", consistent with NO_SHOW color used in AppointmentDetailPage
- Title + Tag flex layout matches `AppointmentDetailPage.tsx` (line 59-62) pattern exactly

**Implementation Detail -- Title Row Pattern**:
```
Current (PatientDetailPage.tsx line 59-61):
  <Title level={2}>
    {patient.firstName} {patient.lastName}
  </Title>

Target (matches AppointmentDetailPage.tsx line 59-62):
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
    <Title level={2}>
      {patient.firstName} {patient.lastName}
    </Title>
    {noShowCount > 0 && (
      <Tag color="orange">{noShowCount} No-Shows</Tag>
    )}
  </div>
```

This exact flex + Tag pattern already exists in `AppointmentDetailPage.tsx`.

### Mockup 3: AppointmentTable -- NO_SHOW Tag Color Fix

**Context**: In the appointment list table, the status column renders a colored Tag for each row. Currently, NO_SHOW falls through to the default blue color (same as SCHEDULED), making it visually indistinguishable. The fix adds an explicit orange mapping.

```
BEFORE (current status color mapping):
┌──────────────────────────────────────────────────────────────┐
│  Appointment Code │ Patient    │ Status                      │
│───────────────────┼────────────┼─────────────────────────────│
│  APT-001          │ John Smith │ [CONFIRMED]  (green)        │
│  APT-002          │ Jane Doe   │ [CANCELLED]  (red)          │
│  APT-003          │ Bob Lee    │ [SCHEDULED]  (blue)         │
│  APT-004          │ John Smith │ [NO_SHOW]    (blue) <-- BUG │
│  APT-005          │ Jane Doe   │ [COMPLETED]  (blue)         │
└──────────────────────────────────────────────────────────────┘
  Note: NO_SHOW, SCHEDULED, and COMPLETED all render as blue
        because only CONFIRMED and CANCELLED have explicit colors.

AFTER (fixed status color mapping):
┌──────────────────────────────────────────────────────────────┐
│  Appointment Code │ Patient    │ Status                      │
│───────────────────┼────────────┼─────────────────────────────│
│  APT-001          │ John Smith │ [CONFIRMED]  (green)        │
│  APT-002          │ Jane Doe   │ [CANCELLED]  (red)          │
│  APT-003          │ Bob Lee    │ [SCHEDULED]  (blue)         │
│  APT-004          │ John Smith │ [NO_SHOW]    (orange) FIXED │
│  APT-005          │ Jane Doe   │ [COMPLETED]  (blue)         │
└──────────────────────────────────────────────────────────────┘
  Note: NO_SHOW now has distinct orange color, matching
        AppointmentDetailPage.tsx getStatusColor() mapping.
```

**Integration Points**:
- MODIFIED: Status column render function (line 111-114 of AppointmentTable.tsx)
- EXISTING PATTERN: `AppointmentDetailPage.tsx` (line 32-45) already maps NO_SHOW to orange

**Current Code** (AppointmentTable.tsx line 112):
```
const color = status === 'CONFIRMED' ? 'green' : status === 'CANCELLED' ? 'red' : 'blue';
```

**Target**: Add NO_SHOW check before the default fallback:
```
const color = status === 'CONFIRMED' ? 'green'
            : status === 'CANCELLED' ? 'red'
            : status === 'NO_SHOW' ? 'orange'
            : 'blue';
```

This aligns with the `getStatusColor()` function in `AppointmentDetailPage.tsx` which already returns `'orange'` for NO_SHOW.

## Reusable Components

### Ant Design Components (already in project)

- **Alert**: `import { Alert } from 'antd'`
  - Variant: `type="warning"`, `showIcon`
  - **Use for**: No-show warning in BookAppointmentPage
  - **Existing usage**: PaymentModal (error), PatientDetailPage (error), LoginForm (error)
  - **Note**: This is the first `type="warning"` usage in the app. All current uses are `type="error"`. The warning type is appropriate here because the alert is informational, not blocking.

- **Tag**: `import { Tag } from 'antd'`
  - Variant: `color="orange"`
  - **Use for**: No-show count badge on PatientDetailPage, NO_SHOW status in AppointmentTable
  - **Existing usage**: AppointmentTable (status), AppointmentDetailPage (status), InsuranceCard (eligibility), EncounterListPage (counts)

- **Badge**: `import { Badge } from 'antd'`
  - **Not recommended** for PatientDetailPage. Badge is used in NotificationBell for numeric overlays on icons. For a text label next to a title, Tag is the better fit (consistent with AppointmentDetailPage title + status Tag pattern).

### New Hooks (to be created)

- **usePatientNoShowCount**: New custom hook following existing patterns
  - Pattern source: `usePatientDetail` in `src/features/patients/hooks/usePatientDetail.ts`
  - Returns: `{ data: number, isLoading: boolean }`
  - Used by: BookAppointmentPage (on patient select change), PatientDetailPage (on mount)
  - Query key: `['patients', patientCode, 'noShowCount']` (follows `queryKeys.ts` patterns)

### Existing Patterns Reused

| Pattern | Source File | Usage |
|---------|------------|-------|
| Inline conditional Alert | `PaymentModal.tsx` (line 62-64) | Warning Alert in booking form |
| Title + Tag flex row | `AppointmentDetailPage.tsx` (line 59-62) | No-show Tag next to patient name |
| Status-to-color mapping | `AppointmentDetailPage.tsx` (line 32-45) | NO_SHOW -> orange in table |
| Custom data hook | `usePatientDetail.ts` | New usePatientNoShowCount hook |

## Implementation Notes

### Consistency Checklist
- [x] Warning Alert follows existing inline Alert pattern from PaymentModal
- [x] Tag color="orange" for NO_SHOW matches AppointmentDetailPage.getStatusColor()
- [x] Title + Tag layout matches AppointmentDetailPage flex pattern
- [x] New hook follows usePatientDetail naming and structure conventions
- [x] No new UI patterns introduced -- all elements use existing Ant Design components
- [x] First use of Alert type="warning" is appropriate (informational, not error)

### Accessibility Considerations
- Alert component has built-in ARIA role="alert" with showIcon for visual indicator
- Tag has semantic color and text content (screen readers will read "5 No-Shows")
- Warning does not block form submission -- keyboard navigation flow is unaffected
- Orange color meets contrast requirements on white background (Ant Design default)

### Responsive Behavior
- **Desktop**: All layouts use `maxWidth: 800` (booking form) or full-width (detail page). No change needed.
- **Mobile/Narrow**: Alert and Tag are block-level/inline elements that reflow naturally. The flex row on PatientDetailPage title will wrap gracefully (Tag drops below title on narrow screens, matching AppointmentDetailPage behavior).

## Alternatives Considered

### Booking Warning Placement

**Option A: Alert above entire form (rejected)**
- Place Alert at the top of the Card, before the first Form.Item
- Why rejected: Too far from the patient Select field. Staff may not associate the warning with the selected patient. The cause (patient selection) should be visually close to the effect (warning).

**Option B: Alert below patient Select field (selected)**
- Place Alert immediately after the Patient Form.Item, before Provider Form.Item
- Why selected: Direct visual proximity to the trigger. Staff see warning immediately after making the selection that caused it. Follows PaymentModal pattern of inline contextual alerts.

**Option C: Toast/notification (rejected)**
- Show a toast notification on patient selection
- Why rejected: Toasts are transient and dismissable. A persistent inline warning is more appropriate for information that should remain visible throughout the booking process.

### Patient Detail No-Show Indicator

**Option A: Tag next to title (selected)**
- Orange Tag in the title row, matching AppointmentDetailPage pattern
- Why selected: Reuses an existing layout pattern exactly. Visible immediately on page load. Does not require scrolling or tab switching.

**Option B: Row in PatientInfoCard Descriptions table (rejected)**
- Add a "No-Show Count" row to the Descriptions component
- Why rejected: Less prominent, requires looking at the details table. The title-level placement provides immediate at-a-glance awareness, which is the goal.

**Option C: Separate Alert banner (rejected)**
- Full-width Alert warning at the top of the page
- Why rejected: Overly alarming for a detail/reference page. An Alert banner implies something is wrong or needs action. On the detail page, the no-show count is contextual information, not an actionable warning (unlike the booking page where it is).

---

*Generated by ui-mockup-generator subagent*
