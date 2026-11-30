package com.clinictraining.integration;

import static com.clinictraining.integration.builders.PatientTestBuilder.aPatient;
import static org.junit.jupiter.api.Assertions.assertEquals;

import com.clinictraining.appointment.model.Appointment;
import com.clinictraining.appointment.model.AppointmentSlot;
import com.clinictraining.appointment.model.AppointmentStatus;
import com.clinictraining.appointment.repository.AppointmentRepository;
import com.clinictraining.medbackend.MedBackendApplication;
import com.clinictraining.patient.model.Patient;
import com.clinictraining.patient.model.Provider;
import com.clinictraining.patient.repository.PatientRepository;
import com.clinictraining.patient.repository.ProviderRepository;
import java.time.ZonedDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

/**
 * Integration tests for the AppointmentRepository countByPatientIdAndStatus query.
 *
 * <p>Verifies that the derived query correctly counts appointments by patient and status,
 * which supports the patient no-show count feature. Uses the demo profile with embedded
 * PostgreSQL (no Docker required).
 */
@SpringBootTest(classes = MedBackendApplication.class)
@ActiveProfiles("demo")
@Transactional
class AppointmentNoShowCountIT {

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private ProviderRepository providerRepository;

    private Patient testPatient;
    private Provider testProvider;

    @BeforeEach
    void setUp() {
        testPatient = patientRepository.save(
                aPatient()
                        .withName("Test", "Patient")
                        .build()
        );

        testProvider = new Provider();
        testProvider.setProviderCode("PROV-TEST-" + System.nanoTime());
        testProvider.setFirstName("Test");
        testProvider.setLastName("Doctor");
        testProvider.setSpecialty("General");
        testProvider.setZoneId("America/New_York");
        testProvider = providerRepository.save(testProvider);
    }

    @Test
    void shouldReturnCorrectCountWhenPatientHasMultipleNoShowAppointments() {
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.COMPLETED);
        createAppointment(testPatient, AppointmentStatus.CANCELLED);

        long noShowCount = appointmentRepository.countByPatientIdAndStatus(
                testPatient.getId(), AppointmentStatus.NO_SHOW);

        assertEquals(3, noShowCount);
    }

    @Test
    void shouldReturnZeroWhenPatientHasNoNoShowAppointments() {
        createAppointment(testPatient, AppointmentStatus.COMPLETED);
        createAppointment(testPatient, AppointmentStatus.SCHEDULED);
        createAppointment(testPatient, AppointmentStatus.CANCELLED);

        long noShowCount = appointmentRepository.countByPatientIdAndStatus(
                testPatient.getId(), AppointmentStatus.NO_SHOW);

        assertEquals(0, noShowCount);
    }

    @Test
    void shouldCountOnlyNoShowAppointmentsForSpecificPatient() {
        Patient otherPatient = patientRepository.save(
                aPatient()
                        .withName("Other", "Patient")
                        .build()
        );

        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(otherPatient, AppointmentStatus.NO_SHOW);
        createAppointment(otherPatient, AppointmentStatus.NO_SHOW);
        createAppointment(otherPatient, AppointmentStatus.NO_SHOW);

        long testPatientCount = appointmentRepository.countByPatientIdAndStatus(
                testPatient.getId(), AppointmentStatus.NO_SHOW);
        long otherPatientCount = appointmentRepository.countByPatientIdAndStatus(
                otherPatient.getId(), AppointmentStatus.NO_SHOW);

        assertEquals(2, testPatientCount);
        assertEquals(3, otherPatientCount);
    }

    private Appointment createAppointment(Patient patient, AppointmentStatus status) {
        Appointment appointment = new Appointment();
        appointment.setPatient(patient);
        appointment.setProvider(testProvider);
        appointment.setStatus(status);
        ZonedDateTime now = ZonedDateTime.now();
        appointment.setSlot(new AppointmentSlot(now, now.plusHours(1)));
        return appointmentRepository.save(appointment);
    }
}
