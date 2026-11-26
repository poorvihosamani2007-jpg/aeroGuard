package com.aeroguard.service.impl;

import com.aeroguard.model.AQIResult;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.AQICalculator;

import java.util.EnumMap;
import java.util.Map;

/**
 * Pure Java implementation of the National AQI (CPCB) piecewise linear interpolation engine.
 * Supports Good (0-50), Satisfactory (51-100), Moderate (101-200), Poor (201-300),
 * Very Poor (301-400), and Severe (401-500).
 */
public class StandardAQICalculator implements AQICalculator {

    // Each row: { C_low, C_high, I_low, I_high }
    private static final double[][] PM25_BREAKPOINTS = {
            {0.0, 30.0, 0, 50},
            {30.0, 60.0, 51, 100},
            {60.0, 90.0, 101, 200},
            {90.0, 120.0, 201, 300},
            {120.0, 250.0, 301, 400},
            {250.0, 500.0, 401, 500}
    };

    private static final double[][] PM10_BREAKPOINTS = {
            {0.0, 50.0, 0, 50},
            {50.0, 100.0, 51, 100},
            {100.0, 250.0, 101, 200},
            {250.0, 350.0, 201, 300},
            {350.0, 430.0, 301, 400},
            {430.0, 600.0, 401, 500}
    };

    private static final double[][] NO2_BREAKPOINTS = {
            {0.0, 40.0, 0, 50},
            {40.0, 80.0, 51, 100},
            {80.0, 180.0, 101, 200},
            {180.0, 280.0, 201, 300},
            {280.0, 400.0, 301, 400},
            {400.0, 600.0, 401, 500}
    };

    private static final double[][] SO2_BREAKPOINTS = {
            {0.0, 40.0, 0, 50},
            {40.0, 80.0, 51, 100},
            {80.0, 380.0, 101, 200},
            {380.0, 800.0, 201, 300},
            {800.0, 1600.0, 301, 400},
            {1600.0, 2400.0, 401, 500}
    };

    private static final double[][] CO_BREAKPOINTS = {
            {0.0, 1.0, 0, 50},
            {1.0, 2.0, 51, 100},
            {2.0, 10.0, 101, 200},
            {10.0, 17.0, 201, 300},
            {17.0, 34.0, 301, 400},
            {34.0, 50.0, 401, 500}
    };

    private static final double[][] O3_BREAKPOINTS = {
            {0.0, 50.0, 0, 50},
            {50.0, 100.0, 51, 100},
            {100.0, 168.0, 101, 200},
            {168.0, 208.0, 201, 300},
            {208.0, 748.0, 301, 400},
            {748.0, 1000.0, 401, 500}
    };

    private static final Map<PollutantType, double[][]> BREAKPOINT_TABLE = new EnumMap<>(PollutantType.class);

    static {
        BREAKPOINT_TABLE.put(PollutantType.PM2_5, PM25_BREAKPOINTS);
        BREAKPOINT_TABLE.put(PollutantType.PM10, PM10_BREAKPOINTS);
        BREAKPOINT_TABLE.put(PollutantType.NO2, NO2_BREAKPOINTS);
        BREAKPOINT_TABLE.put(PollutantType.SO2, SO2_BREAKPOINTS);
        BREAKPOINT_TABLE.put(PollutantType.CO, CO_BREAKPOINTS);
        BREAKPOINT_TABLE.put(PollutantType.O3, O3_BREAKPOINTS);
    }

    @Override
    public int calculateSubIndex(PollutantType pollutant, double concentration) {
        if (concentration <= 0.0) {
            return 0;
        }
        double[][] breakpoints = BREAKPOINT_TABLE.get(pollutant);
        if (breakpoints == null) {
            return 0;
        }
        for (double[] bp : breakpoints) {
            double cLow = bp[0];
            double cHigh = bp[1];
            double iLow = bp[2];
            double iHigh = bp[3];
            if (concentration >= cLow && concentration <= cHigh) {
                double interpolated = ((iHigh - iLow) / (cHigh - cLow)) * (concentration - cLow) + iLow;
                return (int) Math.round(interpolated);
            }
        }
        return 500;
    }

    @Override
    public AQIResult calculateAQI(PollutionReading reading) {
        Map<PollutantType, Double> map = new EnumMap<>(PollutantType.class);
        map.put(PollutantType.PM2_5, reading.getPm25());
        map.put(PollutantType.PM10, reading.getPm10());
        map.put(PollutantType.NO2, reading.getNo2());
        map.put(PollutantType.SO2, reading.getSo2());
        map.put(PollutantType.CO, reading.getCo());
        map.put(PollutantType.O3, reading.getO3());
        return calculateAQI(map);
    }

    @Override
    public AQIResult calculateAQI(Map<PollutantType, Double> concentrations) {
        Map<PollutantType, Integer> subIndices = new EnumMap<>(PollutantType.class);
        int maxAqi = 0;
        PollutantType dominant = PollutantType.PM2_5;

        for (PollutantType type : PollutantType.values()) {
            double conc = concentrations.getOrDefault(type, 0.0);
            int sub = calculateSubIndex(type, conc);
            subIndices.put(type, sub);
            if (sub >= maxAqi) {
                maxAqi = sub;
                dominant = type;
            }
        }

        AQICategory category = AQICategory.fromAqi(maxAqi);
        return new AQIResult(maxAqi, category, dominant, subIndices);
    }
}
