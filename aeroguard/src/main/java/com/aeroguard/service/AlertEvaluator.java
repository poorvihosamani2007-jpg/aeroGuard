package com.aeroguard.service;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;

import java.util.Optional;

public interface AlertEvaluator {
    Optional<PollutionAlert> evaluate(PollutionReading reading, MonitoringStation station, int thresholdAqi);
}
