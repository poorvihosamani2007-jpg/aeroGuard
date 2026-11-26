package com.aeroguard.model.enums;

public enum SensorStatus {
    ONLINE("Online"),
    OFFLINE("Offline"),
    CALIBRATING("Calibrating"),
    FAULTY("Faulty");

    private final String displayName;

    SensorStatus(String displayName) {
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
