package com.aeroguard.service;

import com.aeroguard.model.HealthRecommendation;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.impl.HealthRecommendationEngine;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class HealthRecommendationEngineTest {

    private final HealthRecommendationEngine engine = new HealthRecommendationEngine();

    @Test
    void testEveryCategoryProducesCompleteGuidance() {
        for (AQICategory category : AQICategory.values()) {
            HealthRecommendation rec = engine.getRecommendation(category, PollutantType.PM2_5);
            assertNotNull(rec);
            assertEquals(category, rec.getCategory());
            assertFalse(rec.getHeadline().isBlank());
            assertFalse(rec.getGeneralPublicAdvice().isBlank());
            assertFalse(rec.getSensitiveGroupsAdvice().isBlank());
            assertFalse(rec.getEnvironmentalAction().isBlank());
            assertFalse(rec.getPollutantSpecificTip().isBlank());
        }
    }

    @Test
    void testOverloadedAqiValueLookup() {
        HealthRecommendation rec = engine.getRecommendation(435, PollutantType.NO2);
        assertEquals(AQICategory.SEVERE, rec.getCategory());
        assertEquals(PollutantType.NO2, rec.getDominantPollutant());
    }
}
