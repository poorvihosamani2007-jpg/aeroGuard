package com.aeroguard.model.enums;

public enum UserRole {
    ADMIN("Administrator"),
    OPERATOR("Monitoring Operator"),
    PUBLIC("Public Viewer");

    private final String displayName;

    UserRole(String displayName) {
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
