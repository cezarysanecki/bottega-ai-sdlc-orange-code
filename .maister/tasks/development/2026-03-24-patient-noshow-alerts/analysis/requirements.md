# Requirements — Patient No-Show Tracking & Staff Alerts

## Initial Description
The clinic wants to know which patients frequently miss appointments without canceling. After a certain number of no-shows, the staff should be alerted when that patient books again.

## Clarifications (Phase 1)
- Threshold: 3 no-shows to flag a patient
- Time window: All-time (no expiration)
- Alert method: Inline warning banner during booking
- Patient view: Show no-show count + badge on patient detail page

## Scope Decisions (Phase 2)
- Warning timing: On patient selection (pre-submission)
- No-show count exposed as separate query/endpoint (not in PatientSummary)
- Configurable threshold via application.properties (clinic.noshow.alert-threshold=3)
- Fix NO_SHOW tag color from blue to orange in AppointmentTable

## Requirements Q&A (Phase 5)
- Data approach: Query-based COUNT on appointments table (no denormalized counter)
- User journey: Inline in existing BookAppointmentPage, no new pages
- Code templates: ReminderLog entity, useNotificationPolling hook, existing Mark No Show button
- Warning UX: Persistent until submission (not dismissible)

## Functional Requirements

### FR-1: No-Show Count Query
- Backend provides a way to query the all-time no-show count for a given patient
- Query: COUNT appointments WHERE patient_id = X AND status = 'NO_SHOW'
- Exposed as a separate REST endpoint and/or GraphQL query
- Returns: { patientCode, noShowCount, isAboveThreshold }

### FR-2: Booking Warning
- When staff selects a patient in the booking form, the system checks their no-show count
- If count >= configurable threshold (default 3), an orange/warning Alert banner appears below the patient select
- Message includes the exact no-show count
- Warning is persistent (not dismissible), stays visible until patient is deselected or form is submitted
- Warning does NOT block booking — it is informational only

### FR-3: Patient Detail Badge
- Patient detail page shows the no-show count as an orange Tag/Badge next to the patient name
- Only displayed when count > 0
- Shows the count number (e.g., "3 No-Shows")

### FR-4: NO_SHOW Tag Color Fix
- In AppointmentTable, change the NO_SHOW status tag color from blue (default) to orange
- Match the orange color already used in AppointmentDetailPage.tsx for NO_SHOW

### FR-5: Configurable Threshold
- Threshold stored in application.properties: clinic.noshow.alert-threshold=3
- Injected via @Value in service, with default of 3

## Reusability Opportunities
- ReminderLog entity pattern for any new entity
- useNotificationPolling hook pattern for new React Query hooks
- AppointmentDetailPage NO_SHOW color mapping for consistent tag colors
- PaymentModal conditional Alert pattern for booking warning

## Scope Boundaries
- No blocking of bookings — warning only
- No automated flagging/unflagging via scheduled jobs
- No notification bell alerts — inline warning only
- No patient list filtering by no-show status (future enhancement)
- No email/SMS notifications for no-shows
