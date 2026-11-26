package com.aeroguard.service.impl;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AlertSeverity;
import com.aeroguard.service.AlertEvaluator;

import java.util.Optional;

/**
 * Evaluates incoming readings against the configured AQI alert threshold.
 */
public class ThresholdAlertEvaluator implements AlertEvaluator {

    @Override
    public Optional<PollutionAlert> evaluate(PollutionReading reading, MonitoringStation station, int thresholdAqi) {
        if (reading == null || reading.getAqiValue() < thresholdAqi) {
            return Optional.empty();
        }
        String stationName = station != null ? station.getName() : ("Station #" + reading.getStationId());
        AlertSeverity severity = AlertSeverity.fromAqi(reading.getAqiValue());
        String message = String.format("%s air quality detected at %s (AQI %d, dominant: %s).",
                reading.getAqiCategory().getLabel(),
                stationName,
                reading.getAqiValue(),
                reading.getDominantPollutant().getDisplayName());

        PollutionAlert alert = new PollutionAlert(
                reading.getStationId(),
                reading.getId(),
                reading.getAqiValue(),
                severity,
                message
        );
        return Optional.of(alert);
    }
}
