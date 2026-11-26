package com.aeroguard.model.enums;

public enum SimulationScenario {
    NORMAL("Normal Ambient Conditions", 1.0),
    RUSH_HOUR("Rush Hour Traffic Surge", 1.85),
    POLLUTION_EVENT("Acute Pollution Event", 3.1);

    private final String displayName;
    private final double intensityMultiplier;

    SimulationScenario(String displayName, double intensityMultiplier) {
        this.displayName = displayName;
        this.intensityMultiplier = intensityMultiplier;
    }

    public String getDisplayName() {
        return displayName;
    }

    public double getIntensityMultiplier() {
        return intensityMultiplier;
    }

    @Override
    public String toString() {
        return displayName;
    }
}
