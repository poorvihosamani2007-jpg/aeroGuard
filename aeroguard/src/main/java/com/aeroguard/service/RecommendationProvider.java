package com.aeroguard.service;

import com.aeroguard.model.HealthRecommendation;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;

public interface RecommendationProvider {

    HealthRecommendation getRecommendation(AQICategory category, PollutantType dominantPollutant);

    HealthRecommendation getRecommendation(int aqiValue, PollutantType dominantPollutant);
}
