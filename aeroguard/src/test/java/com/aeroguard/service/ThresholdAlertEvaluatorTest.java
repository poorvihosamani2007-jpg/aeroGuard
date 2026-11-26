package com.aeroguard.service;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.AlertSeverity;
import com.aeroguard.model.enums.AlertStatus;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.service.impl.ThresholdAlertEvaluator;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ThresholdAlertEvaluatorTest {

    private final ThresholdAlertEvaluator evaluator = new ThresholdAlertEvaluator();
    private final MonitoringStation station = new MonitoringStation(
            1L, "STN-01", "Main Gate", "Traffic", 12.97, 77.59, StationStatus.ACTIVE, LocalDateTime.now());

    @Test
    void testNoAlertBelowThreshold() {
        PollutionReading reading = new PollutionReading(
                10L, 1L, null, 40, 75, 30, 12, 1.0, 40, 28, 60,
                90, AQICategory.SATISFACTORY, PollutantType.PM10, false, 1L, LocalDateTime.now());
        Optional<PollutionAlert> alert = evaluator.evaluate(reading, station, 150);
        assertTrue(alert.isEmpty());
    }

    @Test
    void testAlertTriggeredAboveThreshold() {
        PollutionReading reading = new PollutionReading(
                11L, 1L, null, 150, 280, 140, 30, 4.0, 70, 32, 48,
                324, AQICategory.VERY_POOR, PollutantType.PM2_5, false, 1L, LocalDateTime.now());
        Optional<PollutionAlert> alertOpt = evaluator.evaluate(reading, station, 150);
        assertTrue(alertOpt.isPresent());
        PollutionAlert alert = alertOpt.get();
        assertEquals(AlertSeverity.SEVERE, alert.getSeverity());
        assertEquals(AlertStatus.OPEN, alert.getStatus());
        assertTrue(alert.getMessage().contains("Main Gate"));
    }
}
