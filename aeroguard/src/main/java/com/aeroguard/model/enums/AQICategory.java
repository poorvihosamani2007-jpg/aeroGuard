package com.aeroguard.model.enums;

/**
 * Standard 6-level National Air Quality Index categories (CPCB scale: 0 to 500).
 */
public enum AQICategory {
    GOOD(0, 50, "Good", "#16A34A", "Minimal impact on health."),
    SATISFACTORY(51, 100, "Satisfactory", "#65A30D", "Minor breathing discomfort to sensitive people."),
    MODERATE(101, 200, "Moderate", "#D97706", "Breathing discomfort to people with lung/heart disease."),
    POOR(201, 300, "Poor", "#EA580C", "Breathing discomfort to most people on prolonged exposure."),
    VERY_POOR(301, 400, "Very Poor", "#DC2626", "Respiratory illness on prolonged exposure."),
    SEVERE(401, 500, "Severe", "#7F1D1D", "Affects healthy people and seriously impacts those with existing conditions.");

    private final int minAqi;
    private final int maxAqi;
    private final String label;
    private final String hexColor;
    private final String healthSummary;

    AQICategory(int minAqi, int maxAqi, String label, String hexColor, String healthSummary) {
        this.minAqi = minAqi;
        this.maxAqi = maxAqi;
        this.label = label;
        this.hexColor = hexColor;
        this.healthSummary = healthSummary;
    }

    public int getMinAqi() {
        return minAqi;
    }

    public int getMaxAqi() {
        return maxAqi;
    }

    public String getLabel() {
        return label;
    }

    public String getHexColor() {
        return hexColor;
    }

    public String getHealthSummary() {
        return healthSummary;
    }

    public static AQICategory fromAqi(int aqi) {
        int clamped = Math.max(0, Math.min(500, aqi));
        for (AQICategory category : values()) {
            if (clamped >= category.minAqi && clamped <= category.maxAqi) {
                return category;
            }
        }
        return SEVERE;
    }

    @Override
    public String toString() {
        return label;
    }
}
