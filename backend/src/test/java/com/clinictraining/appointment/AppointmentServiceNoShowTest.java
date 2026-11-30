package com.clinictraining.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.clinictraining.appointment.model.AppointmentStatus;
import com.clinictraining.appointment.model.NoShowInfo;
import com.clinictraining.appointment.repository.AppointmentRepository;
import com.clinictraining.appointment.repository.AppointmentTypeRepository;
import com.clinictraining.appointment.repository.RoomRepository;
import com.clinictraining.patient.PatientQueryService;
import com.clinictraining.patient.model.Patient;
import com.clinictraining.patient.repository.ProviderRepository;
import com.clinictraining.shared.ClinicClock;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Unit tests for AppointmentService.getNoShowCount method.
 *
 * <p>Verifies no-show count retrieval and threshold comparison logic
 * using mocked dependencies.
 */
@ExtendWith(MockitoExtension.class)
class AppointmentServiceNoShowTest {

    @Mock
    private AppointmentRepository appointmentRepository;

    @Mock
    private AppointmentTypeRepository appointmentTypeRepository;

    @Mock
    private RoomRepository roomRepository;

    @Mock
    private PatientQueryService patientQueryService;

    @Mock
    private ProviderRepository providerRepository;

    @Mock
    private ClinicClock clinicClock;

    private final MeterRegistry meterRegistry = new SimpleMeterRegistry();

    private AppointmentService appointmentService;

    private static final int THRESHOLD = 3;

    @BeforeEach
    void setUp() {
        appointmentService = new AppointmentService(
                appointmentRepository,
                appointmentTypeRepository,
                roomRepository,
                patientQueryService,
                providerRepository,
                clinicClock,
                meterRegistry,
                THRESHOLD
        );
    }

    @Test
    void shouldReturnAboveThresholdTrueWhenCountExceedsThreshold() {
        Patient patient = createPatient(42L, "PAT-1001");
        when(patientQueryService.findEntity("PAT-1001")).thenReturn(patient);
        when(appointmentRepository.countByPatientIdAndStatus(42L, AppointmentStatus.NO_SHOW))
                .thenReturn(5L);

        NoShowInfo result = appointmentService.getNoShowCount("PAT-1001");

        assertEquals("PAT-1001", result.patientCode());
        assertEquals(5, result.noShowCount());
        assertTrue(result.aboveThreshold());
    }

    @Test
    void shouldReturnAboveThresholdFalseWhenCountBelowThreshold() {
        Patient patient = createPatient(43L, "PAT-1002");
        when(patientQueryService.findEntity("PAT-1002")).thenReturn(patient);
        when(appointmentRepository.countByPatientIdAndStatus(43L, AppointmentStatus.NO_SHOW))
                .thenReturn(1L);

        NoShowInfo result = appointmentService.getNoShowCount("PAT-1002");

        assertEquals("PAT-1002", result.patientCode());
        assertEquals(1, result.noShowCount());
        assertFalse(result.aboveThreshold());
    }

    @Test
    void shouldReturnAboveThresholdTrueWhenCountEqualsThreshold() {
        Patient patient = createPatient(44L, "PAT-1003");
        when(patientQueryService.findEntity("PAT-1003")).thenReturn(patient);
        when(appointmentRepository.countByPatientIdAndStatus(44L, AppointmentStatus.NO_SHOW))
                .thenReturn(3L);

        NoShowInfo result = appointmentService.getNoShowCount("PAT-1003");

        assertEquals("PAT-1003", result.patientCode());
        assertEquals(3, result.noShowCount());
        assertTrue(result.aboveThreshold());
    }

    @Test
    void shouldResolvePatientByCodeViaPatientQueryService() {
        Patient patient = createPatient(45L, "PAT-1004");
        when(patientQueryService.findEntity("PAT-1004")).thenReturn(patient);
        when(appointmentRepository.countByPatientIdAndStatus(45L, AppointmentStatus.NO_SHOW))
                .thenReturn(0L);

        appointmentService.getNoShowCount("PAT-1004");

        verify(patientQueryService).findEntity("PAT-1004");
        verify(appointmentRepository).countByPatientIdAndStatus(45L, AppointmentStatus.NO_SHOW);
    }

    @Test
    void shouldThrowIllegalArgumentExceptionWhenPatientCodeDoesNotExist() {
        when(patientQueryService.findEntity("PAT-UNKNOWN"))
                .thenThrow(new IllegalArgumentException("Unknown patient code PAT-UNKNOWN"));

        assertThrows(IllegalArgumentException.class,
                () -> appointmentService.getNoShowCount("PAT-UNKNOWN"));
    }

    @Test
    void shouldReturnAboveThresholdFalseWhenCountIsZero() {
        Patient patient = createPatient(46L, "PAT-1005");
        when(patientQueryService.findEntity("PAT-1005")).thenReturn(patient);
        when(appointmentRepository.countByPatientIdAndStatus(46L, AppointmentStatus.NO_SHOW))
                .thenReturn(0L);

        NoShowInfo result = appointmentService.getNoShowCount("PAT-1005");

        assertEquals("PAT-1005", result.patientCode());
        assertEquals(0, result.noShowCount());
        assertFalse(result.aboveThreshold());
    }

    private Patient createPatient(Long id, String code) {
        Patient patient = new Patient();
        patient.setId(id);
        patient.setPatientCode(code);
        patient.setFirstName("Test");
        patient.setLastName("Patient");
        return patient;
    }
}
