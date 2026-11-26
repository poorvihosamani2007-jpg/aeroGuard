package com.aeroguard.service.impl;

import com.aeroguard.model.HealthRecommendation;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.RecommendationProvider;

import java.util.EnumMap;
import java.util.Map;

/**
 * Provides health precautions and campus/urban environmental mitigation advice
 * mapped by AQI category and dominant pollutant.
 */
public class HealthRecommendationEngine implements RecommendationProvider {

    private static final Map<PollutantType, String> POLLUTANT_TIPS = new EnumMap<>(PollutantType.class);

    static {
        POLLUTANT_TIPS.put(PollutantType.PM2_5,
                "Fine particulate matter (PM2.5) penetrates deep lungs; use N95 masks outdoors and run HEPA purifiers indoors.");
        POLLUTANT_TIPS.put(PollutantType.PM10,
                "Coarse dust (PM10) elevated; suppress construction/road dust with water misting and keep windows closed.");
        POLLUTANT_TIPS.put(PollutantType.NO2,
                "Nitrogen Dioxide (NO2) spike indicates vehicular emissions; restrict idling near campus gates and pedestrian zones.");
        POLLUTANT_TIPS.put(PollutantType.SO2,
                "Sulfur Dioxide (SO2) elevated; inspect laboratory vents and diesel generator exhaust stacks immediately.");
        POLLUTANT_TIPS.put(PollutantType.CO,
                "Carbon Monoxide (CO) elevated; ensure strong cross-ventilation in enclosed garages, basements, and mechanical labs.");
        POLLUTANT_TIPS.put(PollutantType.O3,
                "Ground-level Ozone (O3) elevated; reschedule strenuous afternoon outdoor sports when solar radiation peaks.");
    }

    @Override
    public HealthRecommendation getRecommendation(int aqiValue, PollutantType dominantPollutant) {
        return getRecommendation(AQICategory.fromAqi(aqiValue), dominantPollutant);
    }

    @Override
    public HealthRecommendation getRecommendation(AQICategory category, PollutantType dominantPollutant) {
        PollutantType pollutant = dominantPollutant != null ? dominantPollutant : PollutantType.PM2_5;
        String tip = POLLUTANT_TIPS.getOrDefault(pollutant, "Monitor air quality updates regularly.");

        switch (category) {
            case GOOD:
                return new HealthRecommendation(
                        category, pollutant,
                        "Clean Air — Ideal for All Outdoor Activities",
                        "Air quality poses little or no risk. Normal outdoor exercise and campus events can proceed freely.",
                        "No special precautions required for children, elderly, or asthma patients.",
                        "Maintain green-belt irrigation and continue routine preventive sensor calibration.",
                        tip
                );
            case SATISFACTORY:
                return new HealthRecommendation(
                        category, pollutant,
                        "Acceptable Air Quality — Minor Sensitivity Risk",
                        "Air quality is generally acceptable for most students and staff.",
                        "Unusually sensitive individuals should monitor for mild coughing or throat irritation during heavy exertion.",
                        "Encourage cycling, electric campus shuttles, and natural classroom ventilation.",
                        tip
                );
            case MODERATE:
                return new HealthRecommendation(
                        category, pollutant,
                        "Moderate Pollution — Caution for Vulnerable Groups",
                        "Healthy individuals can continue routine activities but should avoid prolonged intense roadside exertion.",
                        "People with asthma, heart disease, children, and elderly should limit extended outdoor activity.",
                        "Reduce vehicle congestion near Main Gate and avoid open leaf or waste burning.",
                        tip
                );
            case POOR:
                return new HealthRecommendation(
                        category, pollutant,
                        "Poor Air Quality — Limit Outdoor Exposure",
                        "Reduce prolonged outdoor physical activities and wear a certified N95/FFP2 mask near traffic zones.",
                        "Sensitive groups should remain indoors with filtered air and keep rescue medication accessible.",
                        "Deploy campus dust suppression, enforce no-idling zones, and shift PE classes indoors.",
                        tip
                );
            case VERY_POOR:
                return new HealthRecommendation(
                        category, pollutant,
                        "Very Poor Air Quality — Health Warning Active",
                        "Avoid outdoor exercise and non-essential exposure. Keep hostel and classroom windows sealed.",
                        "High risk of respiratory distress; vulnerable individuals must stay strictly indoors.",
                        "Activate campus air-quality advisory notices, pause dust-generating maintenance, and inspect exhaust sources.",
                        tip
                );
            case SEVERE:
            default:
                return new HealthRecommendation(
                        category, pollutant,
                        "SEVERE Air Quality Emergency — Immediate Action Required",
                        "Remain indoors across all campus zones. Wear N95 respirators if stepping outside is unavoidable.",
                        "Emergency risk for all demographics including healthy adults; seek medical help for breathing difficulty.",
                        "Suspend outdoor gatherings and construction immediately; trigger emergency campus sustainability protocol.",
                        tip
                );
        }
    }
}
