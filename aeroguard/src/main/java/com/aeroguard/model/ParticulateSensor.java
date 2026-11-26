package com.aeroguard.model;

import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;
import com.aeroguard.model.enums.SimulationScenario;

import java.time.LocalDateTime;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Concrete sensor subclass specialized for laser particulate matter (PM2.5 and PM10).
 */
public class ParticulateSensor extends Sensor {

    public static final double MAX_PM_RANGE = 1200.0;

    public ParticulateSensor(long stationId, String sensorCode, String modelName,
                             PollutantType measuredPollutant, SensorStatus status) {
        this(0L, stationId, sensorCode, modelName, measuredPollutant,
                measuredPollutant.getUnit(), status, LocalDateTime.now(), LocalDateTime.now());
    }

    public ParticulateSensor(long id, long stationId, String sensorCode, String modelName,
                             PollutantType measuredPollutant, String unit, SensorStatus status,
                             LocalDateTime lastCalibratedAt, LocalDateTime createdAt) {
        super(id, stationId, sensorCode, modelName, SensorType.PARTICULATE,
                measuredPollutant, unit, status, lastCalibratedAt, createdAt);
    }

    @Override
    public boolean isWithinPhysicalRange(double value) {
        return value >= 0.0 && value <= getMaxMeasurableValue();
    }

    @Override
    public double getMaxMeasurableValue() {
        return getMeasuredPollutant() == PollutantType.PM2_5 ? 1000.0 : MAX_PM_RANGE;
    }

    @Override
    public double simulateMeasurement(SimulationScenario scenario) {
        ThreadLocalRandom rng = ThreadLocalRandom.current();
        double base = getMeasuredPollutant() == PollutantType.PM2_5
                ? rng.nextDouble(18.0, 52.0)
                : rng.nextDouble(35.0, 95.0);
        double scaled = base * scenario.getIntensityMultiplier();
        double jitter = rng.nextDouble(-5.0, 12.0);
        double result = Math.max(2.0, Math.min(getMaxMeasurableValue(), scaled + jitter));
        return Math.round(result * 10.0) / 10.0;
    }
}
