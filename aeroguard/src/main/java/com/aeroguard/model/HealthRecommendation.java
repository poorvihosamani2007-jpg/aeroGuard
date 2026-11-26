package com.aeroguard.model;

import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;

/**
 * Immutable health and environmental advisory generated for a given AQI category and dominant pollutant.
 */
public final class HealthRecommendation {

    private final AQICategory category;
    private final PollutantType dominantPollutant;
    private final String headline;
    private final String generalPublicAdvice;
    private final String sensitiveGroupsAdvice;
    private final String environmentalAction;
    private final String pollutantSpecificTip;

    public HealthRecommendation(AQICategory category, PollutantType dominantPollutant,
                                String headline, String generalPublicAdvice,
                                String sensitiveGroupsAdvice, String environmentalAction,
                                String pollutantSpecificTip) {
        this.category = category;
        this.dominantPollutant = dominantPollutant;
        this.headline = headline;
        this.generalPublicAdvice = generalPublicAdvice;
        this.sensitiveGroupsAdvice = sensitiveGroupsAdvice;
        this.environmentalAction = environmentalAction;
        this.pollutantSpecificTip = pollutantSpecificTip;
    }

    public AQICategory getCategory() {
        return category;
    }

    public PollutantType getDominantPollutant() {
        return dominantPollutant;
    }

    public String getHeadline() {
        return headline;
    }

    public String getGeneralPublicAdvice() {
        return generalPublicAdvice;
    }

    public String getSensitiveGroupsAdvice() {
        return sensitiveGroupsAdvice;
    }

    public String getEnvironmentalAction() {
        return environmentalAction;
    }

    public String getPollutantSpecificTip() {
        return pollutantSpecificTip;
    }
}
