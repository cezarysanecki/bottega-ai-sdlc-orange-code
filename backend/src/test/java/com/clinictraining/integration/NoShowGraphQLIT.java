package com.clinictraining.integration;

import static com.clinictraining.integration.builders.PatientTestBuilder.aPatient;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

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
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

/**
 * Integration test for the patientNoShowCount GraphQL query.
 *
 * <p>Verifies the full stack from GraphQL schema through resolver and service
 * to the database, returning correct NoShowInfo with patient code, count,
 * and threshold comparison. Uses TestRestTemplate to call the GraphQL endpoint
 * directly over HTTP.
 */
@SpringBootTest(classes = MedBackendApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("demo")
class NoShowGraphQLIT {

    @Autowired
    private TestRestTemplate restTemplate;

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
                        .withName("NoShow", "Tester")
                        .build()
        );

        testProvider = new Provider();
        testProvider.setProviderCode("PROV-GQL-" + System.nanoTime());
        testProvider.setFirstName("GraphQL");
        testProvider.setLastName("Doctor");
        testProvider.setSpecialty("General");
        testProvider.setZoneId("America/New_York");
        testProvider = providerRepository.save(testProvider);
    }

    @Test
    @SuppressWarnings("unchecked")
    void shouldReturnCorrectNoShowInfoViaGraphQL() {
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.NO_SHOW);
        createAppointment(testPatient, AppointmentStatus.COMPLETED);

        String query = """
                {
                    "query": "{ patientNoShowCount(code: \\"%s\\") { patientCode noShowCount aboveThreshold } }"
                }
                """.formatted(testPatient.getPatientCode());

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> request = new HttpEntity<>(query, headers);

        ResponseEntity<Map> response = restTemplate.postForEntity("/graphql", request, Map.class);

        assertEquals(200, response.getStatusCode().value());

        Map<String, Object> data = (Map<String, Object>) response.getBody().get("data");
        Map<String, Object> noShowInfo = (Map<String, Object>) data.get("patientNoShowCount");

        assertEquals(testPatient.getPatientCode(), noShowInfo.get("patientCode"));
        assertEquals(3, noShowInfo.get("noShowCount"));
        assertTrue((Boolean) noShowInfo.get("aboveThreshold"));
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
