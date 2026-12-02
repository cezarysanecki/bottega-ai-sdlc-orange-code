# Prevent Future Patient Birth Dates

## Goal

Reject patient registration when the supplied date of birth is later than the clinic's current date, while keeping valid past and current dates accepted.

## Acceptance criteria

1. The backend rejects a future date of birth before persisting the patient.
2. The validation uses `ClinicClock`, so tests and clinic time remain controllable.
3. The rejection reports a clear validation message.
4. Today's date and past dates remain valid.
5. The registration form prevents users from selecting future calendar dates.
6. Existing email validation and successful registration behavior remain unchanged.

## Affected files

- `backend/src/main/java/com/clinictraining/patient/PatientDirectory.java`
- `backend/src/test/java/com/clinictraining/patient/PatientDirectoryTest.java`
- `frontend/med-frontend/src/features/patients/PatientRegistrationPage.tsx`

## Implementation steps

1. In `PatientDirectory.registerPatient`, compare `dateOfBirth` with `clinicClock.now().toLocalDate()` after the required-value check and before any repository interaction.
2. Throw `IllegalArgumentException` with a specific message when the date is in the future.
3. Extend `PatientDirectoryTest` with a controlled clinic date and focused scenarios proving:
   - a future date is rejected and the patient is not saved;
   - today's date is accepted;
   - the existing past-date registration path remains valid.
4. Configure the registration page's Ant Design `DatePicker` to disable dates after today. Keep the backend check authoritative because API clients can bypass the UI.
5. Run the focused backend test class, frontend lint, and frontend build.

## Test strategy

- Backend: `cd backend && ./mvnw test -Dtest=PatientDirectoryTest`
- Frontend static validation: `cd frontend/med-frontend && npm run lint`
- Frontend compilation: `cd frontend/med-frontend && npm run build`

## Decisions

- The backend service owns the business validation.
- `ClinicClock` supplies the comparison date instead of calling the system clock directly.
- The frontend adds an early usability guard but is not treated as the security boundary.

## Risks

- The REST layer currently exposes `IllegalArgumentException` using the application's existing error handling; this change does not redesign API error mapping.
- Ant Design date disabling is local-browser date based, while authoritative validation uses clinic time. Around midnight, the backend decision remains final.
