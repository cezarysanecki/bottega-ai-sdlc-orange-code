package com.clinictraining.patient;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.clinictraining.patient.model.Patient;
import com.clinictraining.patient.repository.InsurancePlanRepository;
import com.clinictraining.patient.repository.PatientRepository;
import com.clinictraining.shared.ClinicClock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PatientDirectoryTest {

    @Mock
    private ClinicClock clinicClock;

    @Mock
    private PatientRepository patientRepository;

    @Mock
    private InsurancePlanRepository insurancePlanRepository;

    @InjectMocks
    private PatientDirectory patientDirectory;

    @BeforeEach
    void setUp() {
        when(clinicClock.now()).thenReturn(
                ZonedDateTime.of(2026, 12, 2, 10, 0, 0, 0, ZoneId.of("Europe/Warsaw")));
    }

    @Test
    void rejectsFutureDateOfBirth() {
        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> patientDirectory.registerPatient(
                        "PAT-9000",
                        "Future",
                        "Patient",
                        LocalDate.of(2026, 12, 3),
                        "OTHER",
                        null,
                        null,
                        null));

        assertEquals("Date of birth cannot be in the future", exception.getMessage());
        verify(patientRepository, never()).save(any());
    }

    @Test
    void acceptsCurrentDateOfBirth() {
        when(patientRepository.save(any(Patient.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Patient patient = patientDirectory.registerPatient(
                "PAT-9003",
                "Current",
                "Patient",
                LocalDate.of(2026, 12, 2),
                "OTHER",
                null,
                null,
                null);

        assertEquals(LocalDate.of(2026, 12, 2), patient.getDateOfBirth());
        verify(patientRepository).save(patient);
    }

    @Test
    void rejectsInvalidEmailAddress() {
        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> patientDirectory.registerPatient(
                        "PAT-9001",
                        "Jane",
                        "Doe",
                        LocalDate.of(1990, 5, 10),
                        "FEMALE",
                        null,
                        "invalid-email",
                        "555-0101"));

        assertEquals("Invalid email address", exception.getMessage());
        verify(patientRepository, never()).save(any());
    }

    @Test
    void acceptsValidEmailAddress() {
        when(patientRepository.save(any(Patient.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Patient patient = patientDirectory.registerPatient(
                "PAT-9002",
                "John",
                "Doe",
                LocalDate.of(1985, 2, 14),
                "MALE",
                null,
                "john.doe@example.com",
                "555-0102");

        assertEquals("john.doe@example.com", patient.getEmail());
        verify(patientRepository).save(patient);
    }
}
