package com.aeroguard.model;

import com.aeroguard.model.enums.SimulationScenario;

/**
 * Contract for hardware sensor models capable of producing simulated measurements.
 */
public interface Simulatable {
    double simulateMeasurement(SimulationScenario scenario);
}
