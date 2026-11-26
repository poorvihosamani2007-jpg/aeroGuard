package com.aeroguard.model.enums;

public enum SensorType {
    PARTICULATE("Particulate Matter Sensor"),
    GAS("Gas Concentration Sensor");

    private final String displayName;

    SensorType(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    @Override
    public String toString() {
        return displayName;
    }
}
