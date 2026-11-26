package com.aeroguard.model;

import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;

import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;

/**
 * Immutable value object encapsulating calculated AQI results and pollutant sub-indices.
 */
public final class AQIResult {

    private final int overallAqi;
    private final AQICategory category;
    private final PollutantType dominantPollutant;
    private final Map<PollutantType, Integer> subIndices;

    public AQIResult(int overallAqi, AQICategory category, PollutantType dominantPollutant,
                     Map<PollutantType, Integer> subIndices) {
        this.overallAqi = overallAqi;
        this.category = category;
        this.dominantPollutant = dominantPollutant;
        EnumMap<PollutantType, Integer> copy = new EnumMap<>(PollutantType.class);
        if (subIndices != null) {
            copy.putAll(subIndices);
        }
        this.subIndices = Collections.unmodifiableMap(copy);
    }

    public int getOverallAqi() {
        return overallAqi;
    }

    public AQICategory getCategory() {
        return category;
    }

    public PollutantType getDominantPollutant() {
        return dominantPollutant;
    }

    public Map<PollutantType, Integer> getSubIndices() {
        return subIndices;
    }

    @Override
    public String toString() {
        return "AQI " + overallAqi + " (" + category.getLabel() + ", Dominant: "
                + dominantPollutant.getDisplayName() + ")";
    }
}
