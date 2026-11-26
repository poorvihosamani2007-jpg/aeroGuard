package com.aeroguard.service.impl;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.util.DateTimeUtil;

import java.io.BufferedWriter;
import java.io.IOException;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Exports an executive plain-text environmental air quality summary report.
 */
public class TextSummaryReportGenerator extends AbstractReportGenerator {

    @Override
    public String getFormatName() {
        return "Executive Summary Text";
    }

    @Override
    public String getFileExtension() {
        return ".txt";
    }

    @Override
    protected void writeHeader(BufferedWriter writer, String reportTitle) throws IOException {
        writer.write("================================================================================");
        writer.newLine();
        writer.write("  AEROGUARD — AIR QUALITY MONITORING & ANALYTICS REPORT");
        writer.newLine();
        writer.write("  Title:     " + (reportTitle != null ? reportTitle : "Environmental Summary"));
        writer.newLine();
        writer.write("  Generated: " + DateTimeUtil.formatDisplay(LocalDateTime.now()));
        writer.newLine();
        writer.write("  SDG Scope: SDG 11 (Sustainable Cities) | SDG 3 (Good Health) | SDG 13 (Climate)");
        writer.newLine();
        writer.write("================================================================================");
        writer.newLine();
        writer.newLine();
    }

    @Override
    protected void writeBody(BufferedWriter writer, List<PollutionReading> readings,
                             Map<Long, MonitoringStation> stationMap) throws IOException {
        if (readings.isEmpty()) {
            writer.write("No pollution readings match the selected filters.");
            writer.newLine();
            return;
        }

        double avgAqi = readings.stream().mapToInt(PollutionReading::getAqiValue).average().orElse(0.0);
        int maxAqi = readings.stream().mapToInt(PollutionReading::getAqiValue).max().orElse(0);
        int minAqi = readings.stream().mapToInt(PollutionReading::getAqiValue).min().orElse(0);
        double avgTemp = readings.stream().mapToDouble(PollutionReading::getTemperature).average().orElse(0.0);
        double avgHum = readings.stream().mapToDouble(PollutionReading::getHumidity).average().orElse(0.0);

        writer.write(String.format("Total Readings Analyzed : %d%n", readings.size()));
        writer.write(String.format("Overall Average AQI     : %.1f (%s)%n",
                avgAqi, AQICategory.fromAqi((int) Math.round(avgAqi)).getLabel()));
        writer.write(String.format("Peak / Minimum AQI      : %d / %d%n", maxAqi, minAqi));
        writer.write(String.format("Average Temp / Humidity : %.1f C / %.1f%%%n", avgTemp, avgHum));
        writer.newLine();

        // Category breakdown
        Map<AQICategory, Integer> catCounts = new EnumMap<>(AQICategory.class);
        Map<PollutantType, Integer> domCounts = new EnumMap<>(PollutantType.class);
        Map<Long, Double> stationAqiSum = new HashMap<>();
        Map<Long, Integer> stationCount = new HashMap<>();

        for (PollutionReading r : readings) {
            catCounts.merge(r.getAqiCategory(), 1, Integer::sum);
            domCounts.merge(r.getDominantPollutant(), 1, Integer::sum);
            stationAqiSum.merge(r.getStationId(), (double) r.getAqiValue(), Double::sum);
            stationCount.merge(r.getStationId(), 1, Integer::sum);
        }

        writer.write("AQI CATEGORY DISTRIBUTION");
        writer.newLine();
        writer.write("--------------------------------------------------------------------------------");
        writer.newLine();
        for (AQICategory cat : AQICategory.values()) {
            int count = catCounts.getOrDefault(cat, 0);
            writer.write(String.format("  %-15s : %d readings%n", cat.getLabel(), count));
        }
        writer.newLine();

        writer.write("DOMINANT POLLUTANT FREQUENCY");
        writer.newLine();
        writer.write("--------------------------------------------------------------------------------");
        writer.newLine();
        for (PollutantType p : PollutantType.values()) {
            int count = domCounts.getOrDefault(p, 0);
            if (count > 0) {
                writer.write(String.format("  %-15s : %d readings%n", p.getDisplayName(), count));
            }
        }
        writer.newLine();

        writer.write("STATION-WISE AVERAGE AQI");
        writer.newLine();
        writer.write("--------------------------------------------------------------------------------");
        writer.newLine();
        for (Map.Entry<Long, Integer> entry : stationCount.entrySet()) {
            long sid = entry.getKey();
            int cnt = entry.getValue();
            double avg = stationAqiSum.get(sid) / cnt;
            MonitoringStation st = stationMap.get(sid);
            String label = st != null ? (st.getName() + " [" + st.getZone() + "]") : ("Station #" + sid);
            writer.write(String.format("  %-38s | Readings: %3d | Avg AQI: %5.1f (%s)%n",
                    label, cnt, avg, AQICategory.fromAqi((int) Math.round(avg)).getLabel()));
        }
    }

    @Override
    protected void writeFooter(BufferedWriter writer, List<PollutionReading> readings) throws IOException {
        writer.newLine();
        writer.write("================================================================================");
        writer.newLine();
        writer.write("End of AeroGuard Report");
        writer.newLine();
    }
}
