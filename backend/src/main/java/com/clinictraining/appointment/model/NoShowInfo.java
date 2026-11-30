package com.clinictraining.appointment.model;

/**
 * Data carrier for patient no-show count information.
 *
 * <p>Contains the patient's all-time no-show appointment count and whether
 * it meets or exceeds the configurable alert threshold.
 */
public record NoShowInfo(String patientCode, int noShowCount, boolean aboveThreshold) {
}
