package com.aeroguard.service;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.StationAnalytics;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Computes statistical trends, station-wise comparisons, category distributions,
 * and dominant pollutant frequencies from historical readings.
 */
public class AnalyticsService {

    private final ReadingService readingService;
    private final StationService stationService;

    public AnalyticsService(ReadingService readingService, StationService stationService) {
        this.readingService = readingService;
        this.stationService = stationService;
    }

    public List<StationAnalytics> computeStationComparisons(LocalDate fromDate, LocalDate toDate)
            throws AeroGuardException {
        List<PollutionReading> readings = readingService.getReadings(null, fromDate, toDate);
        Map<Long, MonitoringStation> stationMap = stationService.getStationMap();

        Map<Long, List<PollutionReading>> grouped = new HashMap<>();
        for (PollutionReading r : readings) {
            grouped.computeIfAbsent(r.getStationId(), k -> new ArrayList<>()).add(r);
        }

        List<StationAnalytics> results = new ArrayList<>();
        for (Map.Entry<Long, List<PollutionReading>> entry : grouped.entrySet()) {
            long stationId = entry.getKey();
            List<PollutionReading> list = entry.getValue();
            MonitoringStation st = stationMap.get(stationId);

            double avgAqi = list.stream().mapToInt(PollutionReading::getAqiValue).average().orElse(0.0);
            int minAqi = list.stream().mapToInt(PollutionReading::getAqiValue).min().orElse(0);
            int maxAqi = list.stream().mapToInt(PollutionReading::getAqiValue).max().orElse(0);
            double avgPm25 = list.stream().mapToDouble(PollutionReading::getPm25).average().orElse(0.0);
            double avgPm10 = list.stream().mapToDouble(PollutionReading::getPm10).average().orElse(0.0);
            double avgTemp = list.stream().mapToDouble(PollutionReading::getTemperature).average().orElse(0.0);
            double avgHum = list.stream().mapToDouble(PollutionReading::getHumidity).average().orElse(0.0);
            PollutantType mostFrequentDominant = findMostFrequentDominant(list);

            results.add(new StationAnalytics(
                    stationId,
                    st != null ? st.getName() : ("Station #" + stationId),
                    st != null ? st.getZone() : "-",
                    list.size(),
                    roundOneDecimal(avgAqi),
                    minAqi,
                    maxAqi,
                    roundOneDecimal(avgPm25),
                    roundOneDecimal(avgPm10),
                    roundOneDecimal(avgTemp),
                    roundOneDecimal(avgHum),
                    mostFrequentDominant
            ));
        }
        results.sort(Comparator.comparingDouble(StationAnalytics::getAvgAqi).reversed());
        return results;
    }

    /**
     * Returns an ordered map of Date label -> Average AQI for JavaFX LineChart trends.
     */
    public Map<String, Double> computeDailyAqiTrend(Long stationId, LocalDate fromDate, LocalDate toDate)
            throws AeroGuardException {
        List<PollutionReading> readings = readingService.getReadings(stationId, fromDate, toDate);
        Map<LocalDate, List<Integer>> byDate = new TreeMap<>();
        for (PollutionReading r : readings) {
            if (r.getRecordedAt() != null) {
                LocalDate day = r.getRecordedAt().toLocalDate();
                byDate.computeIfAbsent(day, k -> new ArrayList<>()).add(r.getAqiValue());
            }
        }
        Map<String, Double> trend = new LinkedHashMap<>();
        for (Map.Entry<LocalDate, List<Integer>> entry : byDate.entrySet()) {
            double avg = entry.getValue().stream().mapToInt(Integer::intValue).average().orElse(0.0);
            trend.put(DateTimeUtil.formatDate(entry.getKey()), roundOneDecimal(avg));
        }
        return trend;
    }

    public Map<AQICategory, Integer> computeCategoryDistribution(List<PollutionReading> readings) {
        Map<AQICategory, Integer> counts = new EnumMap<>(AQICategory.class);
        for (AQICategory cat : AQICategory.values()) {
            counts.put(cat, 0);
        }
        for (PollutionReading r : readings) {
            if (r.getAqiCategory() != null) {
                counts.merge(r.getAqiCategory(), 1, Integer::sum);
            }
        }
        return counts;
    }

    public Map<PollutantType, Integer> computeDominantPollutantDistribution(List<PollutionReading> readings) {
        Map<PollutantType, Integer> counts = new EnumMap<>(PollutantType.class);
        for (PollutantType p : PollutantType.values()) {
            counts.put(p, 0);
        }
        for (PollutionReading r : readings) {
            if (r.getDominantPollutant() != null) {
                counts.merge(r.getDominantPollutant(), 1, Integer::sum);
            }
        }
        return counts;
    }

    public PollutantType findMostFrequentDominant(List<PollutionReading> readings) {
        Map<PollutantType, Integer> counts = new EnumMap<>(PollutantType.class);
        for (PollutionReading r : readings) {
            if (r.getDominantPollutant() != null) {
                counts.merge(r.getDominantPollutant(), 1, Integer::sum);
            }
        }
        return counts.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(PollutantType.PM2_5);
    }

    private double roundOneDecimal(double val) {
        return Math.round(val * 10.0) / 10.0;
    }
}
