package com.aeroguard.service;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.HotspotSummary;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.PollutantType;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * Identifies and ranks campus/urban pollution hotspots using a weighted risk score
 * combining average AQI, peak AQI, and threshold exceedance ratio.
 */
public class HotspotDetectionService {

    private final ReadingService readingService;
    private final StationService stationService;
    private final SettingsService settingsService;

    public HotspotDetectionService(ReadingService readingService, StationService stationService,
                                   SettingsService settingsService) {
        this.readingService = readingService;
        this.stationService = stationService;
        this.settingsService = settingsService;
    }

    public List<HotspotSummary> detectHotspots(int lookbackDays) throws AeroGuardException {
        LocalDate to = LocalDate.now();
        LocalDate from = lookbackDays > 0 ? to.minusDays(lookbackDays) : null;
        List<PollutionReading> readings = readingService.getReadings(null, from, to);
        Map<Long, MonitoringStation> stationMap = stationService.getStationMap();
        int threshold = settingsService.getHotspotAqiThreshold();
        return rankHotspots(readings, stationMap, threshold);
    }

    /**
     * Pure computation helper for direct JUnit testing without I/O.
     */
    public List<HotspotSummary> rankHotspots(List<PollutionReading> readings,
                                             Map<Long, MonitoringStation> stationMap,
                                             int exceedanceThresholdAqi) {
        Map<Long, List<PollutionReading>> byStation = new HashMap<>();
        for (PollutionReading r : readings) {
            byStation.computeIfAbsent(r.getStationId(), k -> new ArrayList<>()).add(r);
        }

        PriorityQueue<HotspotSummary> priorityQueue = new PriorityQueue<>();
        for (Map.Entry<Long, List<PollutionReading>> entry : byStation.entrySet()) {
            long stationId = entry.getKey();
            List<PollutionReading> list = entry.getValue();
            if (list.isEmpty()) {
                continue;
            }
            MonitoringStation st = stationMap.get(stationId);
            double avgAqi = list.stream().mapToInt(PollutionReading::getAqiValue).average().orElse(0.0);
            int peakAqi = list.stream().mapToInt(PollutionReading::getAqiValue).max().orElse(0);
            int exceedances = (int) list.stream()
                    .filter(r -> r.getAqiValue() >= exceedanceThresholdAqi)
                    .count();
            double exceedanceRate = (double) exceedances / list.size();

            // Weighted composite risk score (0 - 500 scale)
            double score = (avgAqi * 0.55) + (peakAqi * 0.30) + (exceedanceRate * 100.0 * 0.15);
            score = Math.round(score * 10.0) / 10.0;

            String riskLevel;
            if (score >= 250.0) {
                riskLevel = "CRITICAL HOTSPOT";
            } else if (score >= 165.0) {
                riskLevel = "HIGH RISK";
            } else if (score >= 95.0) {
                riskLevel = "MODERATE WATCH";
            } else {
                riskLevel = "LOW RISK";
            }

            PollutantType primary = findPrimaryPollutant(list);
            priorityQueue.add(new HotspotSummary(
                    stationId,
                    st != null ? st.getStationCode() : ("STN-" + stationId),
                    st != null ? st.getName() : ("Station #" + stationId),
                    st != null ? st.getZone() : "-",
                    list.size(),
                    Math.round(avgAqi * 10.0) / 10.0,
                    peakAqi,
                    exceedances,
                    primary,
                    score,
                    riskLevel
            ));
        }

        List<HotspotSummary> ranked = new ArrayList<>(priorityQueue.size());
        while (!priorityQueue.isEmpty()) {
            ranked.add(priorityQueue.poll());
        }
        return ranked;
    }

    private PollutantType findPrimaryPollutant(List<PollutionReading> list) {
        Map<PollutantType, Integer> freq = new EnumMap<>(PollutantType.class);
        for (PollutionReading r : list) {
            if (r.getDominantPollutant() != null) {
                freq.merge(r.getDominantPollutant(), 1, Integer::sum);
            }
        }
        return freq.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(PollutantType.PM2_5);
    }
}
