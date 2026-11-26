package com.aeroguard.service;

import com.aeroguard.model.AQIResult;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.impl.StandardAQICalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.EnumMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StandardAQICalculatorTest {

    private StandardAQICalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new StandardAQICalculator();
    }

    @Test
    void testGoodCategoryInterpolation() {
        int sub = calculator.calculateSubIndex(PollutantType.PM2_5, 15.0);
        assertEquals(25, sub);
        assertEquals(AQICategory.GOOD, AQICategory.fromAqi(sub));
    }

    @Test
    void testSatisfactoryCategory() {
        int sub = calculator.calculateSubIndex(PollutantType.PM2_5, 45.0);
        assertTrue(sub >= 51 && sub <= 100);
        assertEquals(AQICategory.SATISFACTORY, AQICategory.fromAqi(sub));
    }

    @Test
    void testModerateCategory() {
        int sub = calculator.calculateSubIndex(PollutantType.PM10, 175.0);
        assertTrue(sub >= 101 && sub <= 200);
        assertEquals(AQICategory.MODERATE, AQICategory.fromAqi(sub));
    }

    @Test
    void testPoorCategory() {
        int sub = calculator.calculateSubIndex(PollutantType.PM2_5, 105.0);
        assertTrue(sub >= 201 && sub <= 300);
        assertEquals(AQICategory.POOR, AQICategory.fromAqi(sub));
    }

    @Test
    void testVeryPoorCategory() {
        int sub = calculator.calculateSubIndex(PollutantType.PM2_5, 185.0);
        assertTrue(sub >= 301 && sub <= 400);
        assertEquals(AQICategory.VERY_POOR, AQICategory.fromAqi(sub));
    }

    @Test
    void testSevereCategoryCappedAt500() {
        int sub = calculator.calculateSubIndex(PollutantType.PM2_5, 650.0);
        assertEquals(500, sub);
        assertEquals(AQICategory.SEVERE, AQICategory.fromAqi(sub));
    }

    @Test
    void testReadingDominantPollutantDetection() {
        PollutionReading reading = new PollutionReading(
                1L, null, 20.0, 40.0, 25.0, 12.0, 15.0, 35.0, 29.0, 55.0, false, 1L);
        AQIResult result = calculator.calculateAQI(reading);
        assertEquals(PollutantType.CO, result.getDominantPollutant());
        assertEquals(AQICategory.POOR, result.getCategory());
    }

    @Test
    void testOverloadedMapCalculationMatchesReading() {
        Map<PollutantType, Double> map = new EnumMap<>(PollutantType.class);
        map.put(PollutantType.PM2_5, 95.0);
        map.put(PollutantType.PM10, 120.0);
        map.put(PollutantType.NO2, 45.0);
        map.put(PollutantType.SO2, 18.0);
        map.put(PollutantType.CO, 1.2);
        map.put(PollutantType.O3, 40.0);

        AQIResult result = calculator.calculateAQI(map);
        assertEquals(PollutantType.PM2_5, result.getDominantPollutant());
        assertEquals(AQICategory.POOR, result.getCategory());
        assertEquals(6, result.getSubIndices().size());
    }
}
