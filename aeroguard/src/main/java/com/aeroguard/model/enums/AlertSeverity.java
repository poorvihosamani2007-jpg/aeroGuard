package com.aeroguard.model.enums;

public enum AlertSeverity {
    MODERATE("Moderate", "#D97706"),
    HIGH("High", "#EA580C"),
    SEVERE("Severe", "#DC2626"),
    CRITICAL("Critical", "#7F1D1D");

    private final String label;
    private final String hexColor;

    AlertSeverity(String label, String hexColor) {
        this.label = label;
        this.hexColor = hexColor;
    }

    public String getLabel() {
        return label;
    }

    public String getHexColor() {
        return hexColor;
    }

    public static AlertSeverity fromAqi(int aqi) {
        if (aqi >= 401) {
            return CRITICAL;
        } else if (aqi >= 301) {
            return SEVERE;
        } else if (aqi >= 201) {
            return HIGH;
        }
        return MODERATE;
    }

    @Override
    public String toString() {
        return label;
    }
}
