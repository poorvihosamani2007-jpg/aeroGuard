package com.aeroguard.service.impl;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.util.DateTimeUtil;

import java.io.BufferedWriter;
import java.io.IOException;
import java.util.List;
import java.util.Map;

/**
 * Exports filtered historical pollution readings into RFC-4180 compatible CSV files.
 */
public class CsvReportGenerator extends AbstractReportGenerator {

    @Override
    public String getFormatName() {
        return "CSV Spreadsheet";
    }

    @Override
    public String getFileExtension() {
        return ".csv";
    }

    @Override
    protected void writeHeader(BufferedWriter writer, String reportTitle) throws IOException {
        writer.write("ReadingID,Timestamp,StationCode,StationName,Zone,PM2.5(ug/m3),PM10(ug/m3),"
                + "NO2(ug/m3),SO2(ug/m3),CO(mg/m3),O3(ug/m3),Temp(C),Humidity(%),AQI,Category,"
                + "DominantPollutant,Source");
        writer.newLine();
    }

    @Override
    protected void writeBody(BufferedWriter writer, List<PollutionReading> readings,
                             Map<Long, MonitoringStation> stationMap) throws IOException {
        for (PollutionReading r : readings) {
            MonitoringStation st = stationMap.get(r.getStationId());
            String code = st != null ? st.getStationCode() : ("STN-" + r.getStationId());
            String name = st != null ? st.getName() : "Unknown";
            String zone = st != null ? st.getZone() : "-";
            String line = String.format("%d,%s,%s,%s,%s,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.1f,%.1f,%d,%s,%s,%s",
                    r.getId(),
                    DateTimeUtil.formatDisplay(r.getRecordedAt()),
                    csvEscape(code),
                    csvEscape(name),
                    csvEscape(zone),
                    r.getPm25(),
                    r.getPm10(),
                    r.getNo2(),
                    r.getSo2(),
                    r.getCo(),
                    r.getO3(),
                    r.getTemperature(),
                    r.getHumidity(),
                    r.getAqiValue(),
                    csvEscape(r.getAqiCategory().getLabel()),
                    csvEscape(r.getDominantPollutant().getDisplayName()),
                    r.isSimulated() ? "Simulated" : "Recorded"
            );
            writer.write(line);
            writer.newLine();
        }
    }

    private String csvEscape(String value) {
        if (value == null) {
            return "";
        }
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}
