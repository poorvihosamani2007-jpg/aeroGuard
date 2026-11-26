package com.aeroguard.model;

import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;
import com.aeroguard.model.enums.SimulationScenario;

import java.time.LocalDateTime;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Concrete sensor subclass specialized for electrochemical/optical gas sensors (NO2, SO2, CO, O3).
 */
public class GasSensor extends Sensor {

    public GasSensor(long stationId, String sensorCode, String modelName,
                     PollutantType measuredPollutant, SensorStatus status) {
        this(0L, stationId, sensorCode, modelName, measuredPollutant,
                measuredPollutant.getUnit(), status, LocalDateTime.now(), LocalDateTime.now());
    }

    public GasSensor(long id, long stationId, String sensorCode, String modelName,
                     PollutantType measuredPollutant, String unit, SensorStatus status,
                     LocalDateTime lastCalibratedAt, LocalDateTime createdAt) {
        super(id, stationId, sensorCode, modelName, SensorType.GAS,
                measuredPollutant, unit, status, lastCalibratedAt, createdAt);
    }

    @Override
    public boolean isWithinPhysicalRange(double value) {
        return value >= 0.0 && value <= getMaxMeasurableValue();
    }

    @Override
    public double getMaxMeasurableValue() {
        return getMeasuredPollutant().getMaxValidConcentration();
    }

    @Override
    public double simulateMeasurement(SimulationScenario scenario) {
        ThreadLocalRandom rng = ThreadLocalRandom.current();
        double base;
        switch (getMeasuredPollutant()) {
            case NO2:
                base = rng.nextDouble(20.0, 65.0);
                break;
            case SO2:
                base = rng.nextDouble(10.0, 48.0);
                break;
            case CO:
                base = rng.nextDouble(0.5, 2.2);
                break;
            case O3:
            default:
                base = rng.nextDouble(28.0, 75.0);
                break;
        }
        double scaled = base * scenario.getIntensityMultiplier();
        double result = Math.max(0.1, Math.min(getMaxMeasurableValue(), scaled));
        return Math.round(result * 100.0) / 100.0;
    }
}
