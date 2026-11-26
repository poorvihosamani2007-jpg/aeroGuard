package com.aeroguard.model;

import com.aeroguard.model.enums.PollutantType;

/**
 * Aggregated analytics record for a monitoring station over a selected period.
 */
public class StationAnalytics {

    private final long stationId;
    private final String stationName;
    private final String zone;
    private final int totalReadings;
    private final double avgAqi;
    private final int minAqi;
    private final int maxAqi;
    private final double avgPm25;
    private final double avgPm10;
    private final double avgTemperature;
    private final double avgHumidity;
    private final PollutantType frequentDominantPollutant;

    public StationAnalytics(long stationId, String stationName, String zone, int totalReadings,
                            double avgAqi, int minAqi, int maxAqi, double avgPm25, double avgPm10,
                            double avgTemperature, double avgHumidity,
                            PollutantType frequentDominantPollutant) {
        this.stationId = stationId;
        this.stationName = stationName;
        this.zone = zone;
        this.totalReadings = totalReadings;
        this.avgAqi = avgAqi;
        this.minAqi = minAqi;
        this.maxAqi = maxAqi;
        this.avgPm25 = avgPm25;
        this.avgPm10 = avgPm10;
        this.avgTemperature = avgTemperature;
        this.avgHumidity = avgHumidity;
        this.frequentDominantPollutant = frequentDominantPollutant;
    }

    public long getStationId() {
        return stationId;
    }

    public String getStationName() {
        return stationName;
    }

    public String getZone() {
        return zone;
    }

    public int getTotalReadings() {
        return totalReadings;
    }

    public double getAvgAqi() {
        return avgAqi;
    }

    public int getMinAqi() {
        return minAqi;
    }

    public int getMaxAqi() {
        return maxAqi;
    }

    public double getAvgPm25() {
        return avgPm25;
    }

    public double getAvgPm10() {
        return avgPm10;
    }

    public double getAvgTemperature() {
        return avgTemperature;
    }

    public double getAvgHumidity() {
        return avgHumidity;
    }

    public PollutantType getFrequentDominantPollutant() {
        return frequentDominantPollutant;
    }
}
