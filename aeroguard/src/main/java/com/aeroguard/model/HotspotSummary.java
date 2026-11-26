package com.aeroguard.model;

import com.aeroguard.model.enums.PollutantType;

/**
 * Aggregated risk profile for ranking pollution hotspots across stations.
 * Implements Comparable so PriorityQueue and Collections.sort rank highest risk first.
 */
public class HotspotSummary implements Comparable<HotspotSummary> {

    private final long stationId;
    private final String stationCode;
    private final String stationName;
    private final String zone;
    private final int readingCount;
    private final double averageAqi;
    private final int peakAqi;
    private final int exceedanceCount;
    private final PollutantType primaryPollutant;
    private final double hotspotScore;
    private final String riskLevel;

    public HotspotSummary(long stationId, String stationCode, String stationName, String zone,
                          int readingCount, double averageAqi, int peakAqi,
                          int exceedanceCount, PollutantType primaryPollutant,
                          double hotspotScore, String riskLevel) {
        this.stationId = stationId;
        this.stationCode = stationCode;
        this.stationName = stationName;
        this.zone = zone;
        this.readingCount = readingCount;
        this.averageAqi = averageAqi;
        this.peakAqi = peakAqi;
        this.exceedanceCount = exceedanceCount;
        this.primaryPollutant = primaryPollutant;
        this.hotspotScore = hotspotScore;
        this.riskLevel = riskLevel;
    }

    @Override
    public int compareTo(HotspotSummary other) {
        return Double.compare(other.hotspotScore, this.hotspotScore);
    }

    public long getStationId() {
        return stationId;
    }

    public String getStationCode() {
        return stationCode;
    }

    public String getStationName() {
        return stationName;
    }

    public String getZone() {
        return zone;
    }

    public int getReadingCount() {
        return readingCount;
    }

    public double getAverageAqi() {
        return averageAqi;
    }

    public int getPeakAqi() {
        return peakAqi;
    }

    public int getExceedanceCount() {
        return exceedanceCount;
    }

    public PollutantType getPrimaryPollutant() {
        return primaryPollutant;
    }

    public double getHotspotScore() {
        return hotspotScore;
    }

    public String getRiskLevel() {
        return riskLevel;
    }
}
