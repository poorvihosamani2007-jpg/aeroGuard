package com.aeroguard.model.enums;

public enum StationStatus {
    ACTIVE("Active"),
    MAINTENANCE("Maintenance"),
    INACTIVE("Inactive");

    private final String displayName;

    StationStatus(String displayName) {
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
