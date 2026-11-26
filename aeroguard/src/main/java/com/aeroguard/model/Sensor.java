package com.aeroguard.model;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;

import java.time.LocalDateTime;

/**
 * Abstract base class for hardware air-quality sensors attached to monitoring stations.
 */
public abstract class Sensor extends BaseEntity implements Simulatable {

    private long stationId;
    private String sensorCode;
    private String modelName;
    private SensorType sensorType;
    private PollutantType measuredPollutant;
    private String unit;
    private SensorStatus status;
    private LocalDateTime lastCalibratedAt;

    protected Sensor() {
        super();
        this.status = SensorStatus.ONLINE;
    }

    protected Sensor(long id, long stationId, String sensorCode, String modelName,
                     SensorType sensorType, PollutantType measuredPollutant, String unit,
                     SensorStatus status, LocalDateTime lastCalibratedAt, LocalDateTime createdAt) {
        super(id, createdAt);
        this.stationId = stationId;
        this.sensorCode = sensorCode;
        this.modelName = modelName;
        this.sensorType = sensorType;
        this.measuredPollutant = measuredPollutant;
        this.unit = (unit == null || unit.isBlank()) && measuredPollutant != null
                ? measuredPollutant.getUnit() : unit;
        this.status = status != null ? status : SensorStatus.ONLINE;
        this.lastCalibratedAt = lastCalibratedAt;
    }

    public abstract boolean isWithinPhysicalRange(double value);

    public abstract double getMaxMeasurableValue();

    public void calibrate() {
        this.lastCalibratedAt = LocalDateTime.now();
        this.status = SensorStatus.ONLINE;
    }

    @Override
    public void validate() throws InvalidReadingException {
        if (stationId <= 0) {
            throw new InvalidReadingException("Sensor must be assigned to a valid monitoring station.");
        }
        if (sensorCode == null || sensorCode.isBlank()) {
            throw new InvalidReadingException("Sensor code is required.");
        }
        if (modelName == null || modelName.isBlank()) {
            throw new InvalidReadingException("Sensor model name is required.");
        }
        if (measuredPollutant == null) {
            throw new InvalidReadingException("Measured pollutant is required.");
        }
        if (sensorType == null) {
            throw new InvalidReadingException("Sensor type is required.");
        }
    }

    public static Sensor createByType(long id, long stationId, String sensorCode, String modelName,
                                      SensorType type, PollutantType pollutant, String unit,
                                      SensorStatus status, LocalDateTime lastCalibratedAt,
                                      LocalDateTime createdAt) {
        if (type == SensorType.PARTICULATE) {
            return new ParticulateSensor(id, stationId, sensorCode, modelName, pollutant, unit,
                    status, lastCalibratedAt, createdAt);
        }
        return new GasSensor(id, stationId, sensorCode, modelName, pollutant, unit,
                status, lastCalibratedAt, createdAt);
    }

    public long getStationId() {
        return stationId;
    }

    public void setStationId(long stationId) {
        this.stationId = stationId;
    }

    public String getSensorCode() {
        return sensorCode;
    }

    public void setSensorCode(String sensorCode) {
        this.sensorCode = sensorCode;
    }

    public String getModelName() {
        return modelName;
    }

    public void setModelName(String modelName) {
        this.modelName = modelName;
    }

    public SensorType getSensorType() {
        return sensorType;
    }

    public void setSensorType(SensorType sensorType) {
        this.sensorType = sensorType;
    }

    public PollutantType getMeasuredPollutant() {
        return measuredPollutant;
    }

    public void setMeasuredPollutant(PollutantType measuredPollutant) {
        this.measuredPollutant = measuredPollutant;
    }

    public String getUnit() {
        return unit;
    }

    public void setUnit(String unit) {
        this.unit = unit;
    }

    public SensorStatus getStatus() {
        return status;
    }

    public void setStatus(SensorStatus status) {
        this.status = status;
    }

    public LocalDateTime getLastCalibratedAt() {
        return lastCalibratedAt;
    }

    public void setLastCalibratedAt(LocalDateTime lastCalibratedAt) {
        this.lastCalibratedAt = lastCalibratedAt;
    }

    @Override
    public String toString() {
        return sensorCode + " [" + measuredPollutant.getDisplayName() + "]";
    }
}
