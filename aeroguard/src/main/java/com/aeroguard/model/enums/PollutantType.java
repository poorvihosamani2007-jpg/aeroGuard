package com.aeroguard.model.enums;

/**
 * Supported atmospheric pollutants with physical upper validation limits and measurement units.
 */
public enum PollutantType {
    PM2_5("PM2.5", "ug/m3", 1000.0, SensorType.PARTICULATE),
    PM10("PM10", "ug/m3", 1200.0, SensorType.PARTICULATE),
    NO2("NO2", "ug/m3", 1000.0, SensorType.GAS),
    SO2("SO2", "ug/m3", 3000.0, SensorType.GAS),
    CO("CO", "mg/m3", 100.0, SensorType.GAS),
    O3("O3", "ug/m3", 1500.0, SensorType.GAS);

    private final String displayName;
    private final String unit;
    private final double maxValidConcentration;
    private final SensorType sensorType;

    PollutantType(String displayName, String unit, double maxValidConcentration, SensorType sensorType) {
        this.displayName = displayName;
        this.unit = unit;
        this.maxValidConcentration = maxValidConcentration;
        this.sensorType = sensorType;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getUnit() {
        return unit;
    }

    public double getMaxValidConcentration() {
        return maxValidConcentration;
    }

    public SensorType getSensorType() {
        return sensorType;
    }

    @Override
    public String toString() {
        return displayName + " (" + unit + ")";
    }
}
