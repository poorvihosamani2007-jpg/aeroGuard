package com.aeroguard.service;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.service.impl.CsvReportGenerator;
import com.aeroguard.service.impl.TextSummaryReportGenerator;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Coordinates polymorphic report exports (CSV and Executive Summary Text).
 */
public class ReportService {

    private final ReadingService readingService;
    private final StationService stationService;
    private final SettingsService settingsService;
    private final DataExporter csvExporter = new CsvReportGenerator();
    private final DataExporter textExporter = new TextSummaryReportGenerator();

    public ReportService(ReadingService readingService, StationService stationService,
                         SettingsService settingsService) {
        this.readingService = readingService;
        this.stationService = stationService;
        this.settingsService = settingsService;
    }

    public int exportCsv(Long stationId, LocalDate fromDate, LocalDate toDate, Path destination)
            throws AeroGuardException {
        return exportWith(csvExporter, stationId, fromDate, toDate, destination);
    }

    public int exportTextSummary(Long stationId, LocalDate fromDate, LocalDate toDate, Path destination)
            throws AeroGuardException {
        return exportWith(textExporter, stationId, fromDate, toDate, destination);
    }

    // Overloaded export accepting pre-filtered reading list directly
    public void exportReport(DataExporter exporter, List<PollutionReading> readings, Path destination)
            throws AeroGuardException {
        Map<Long, MonitoringStation> stationMap = stationService.getStationMap();
        String title = settingsService.getCampusName() + " — Air Quality Report";
        exporter.export(readings, stationMap, title, destination);
    }

    private int exportWith(DataExporter exporter, Long stationId, LocalDate fromDate, LocalDate toDate,
                           Path destination) throws AeroGuardException {
        List<PollutionReading> readings = readingService.getReadings(stationId, fromDate, toDate);
        exportReport(exporter, readings, destination);
        return readings.size();
    }
}
