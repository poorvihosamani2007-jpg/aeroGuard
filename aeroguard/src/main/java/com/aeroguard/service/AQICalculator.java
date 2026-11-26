package com.aeroguard.service;

import com.aeroguard.model.AQIResult;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.PollutantType;

import java.util.Map;

/**
 * Contract for calculating Air Quality Index values and sub-indices.
 * Demonstrates compile-time polymorphism via method overloading.
 */
public interface AQICalculator {

    int calculateSubIndex(PollutantType pollutant, double concentration);

    AQIResult calculateAQI(PollutionReading reading);

    AQIResult calculateAQI(Map<PollutantType, Double> concentrations);
}
