# Scope Clarifications — Patient No-Show Tracking & Staff Alerts

## Decisions Made

**Warning timing**: On patient selection (pre-submission). Warning appears immediately when staff selects a flagged patient in the booking form.

**No-show count exposure**: Separate dedicated query/endpoint (not embedded in PatientSummary) to avoid N+1 on patient lists.

**Threshold configuration**: Configurable via `application.properties` (`clinic.noshow.alert-threshold=3`) instead of hardcoded constant.

**NO_SHOW tag color fix**: Include in scope — change from blue (default) to orange/warning color in AppointmentTable.

## Scope Summary

All 3 optional scope items accepted. No scope expansion beyond stated requirements.
