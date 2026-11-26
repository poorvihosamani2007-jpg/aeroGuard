package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.ReportView;
import com.aeroguard.util.DateTimeUtil;
import javafx.collections.FXCollections;
import javafx.scene.Node;
import javafx.stage.FileChooser;

import java.io.File;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public class ReportController implements ScreenController {

    private final ReportView view;
    private final ServiceContainer services;

    public ReportController(ReportView view, ServiceContainer services) {
        this.view = view;
        this.services = services;
        wireEvents();
    }

    private void wireEvents() {
        view.getPreviewButton().setOnAction(e -> generatePreview());
        view.getResetFilterButton().setOnAction(e -> {
            view.getStationCombo().setValue(null);
            view.getFromDatePicker().setValue(null);
            view.getToDatePicker().setValue(null);
            generatePreview();
        });
        view.getExportCsvButton().setOnAction(e -> handleExport(true));
        view.getExportSummaryButton().setOnAction(e -> handleExport(false));
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        try {
            List<MonitoringStation> stations = services.getStationService().getAllStations();
            view.getStationCombo().setItems(FXCollections.observableArrayList(stations));
            generatePreview();
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Report Error", e.getMessage());
        }
    }

    private void generatePreview() {
        try {
            MonitoringStation st = view.getStationCombo().getValue();
            Long stationId = st != null ? st.getId() : null;
            LocalDate from = view.getFromDatePicker().getValue();
            LocalDate to = view.getToDatePicker().getValue();

            List<PollutionReading> readings = services.getReadingService().getReadings(stationId, from, to);
            Map<Long, MonitoringStation> stationMap = services.getStationService().getStationMap();

            StringBuilder sb = new StringBuilder();
            sb.append("AEROGUARD HISTORICAL REPORT PREVIEW\n");
            sb.append("====================================================================\n");
            sb.append("Campus / Community : ").append(services.getSettingsService().getCampusName()).append("\n");
            sb.append("Station Filter     : ").append(st != null ? st.getName() : "All Stations").append("\n");
            sb.append("Date Range         : ")
                    .append(from != null ? DateTimeUtil.formatDate(from) : "Beginning")
                    .append(" to ")
                    .append(to != null ? DateTimeUtil.formatDate(to) : "Today").append("\n");
            sb.append("Matching Records   : ").append(readings.size()).append("\n");

            if (!readings.isEmpty()) {
                double avgAqi = readings.stream().mapToInt(PollutionReading::getAqiValue).average().orElse(0.0);
                int maxAqi = readings.stream().mapToInt(PollutionReading::getAqiValue).max().orElse(0);
                int minAqi = readings.stream().mapToInt(PollutionReading::getAqiValue).min().orElse(0);
                sb.append(String.format("Average AQI        : %.1f (%s)%n",
                        avgAqi, AQICategory.fromAqi((int) Math.round(avgAqi)).getLabel()));
                sb.append(String.format("Min / Peak AQI     : %d / %d%n", minAqi, maxAqi));
                sb.append("\nRECENT RECORDS SAMPLE (up to 20 rows)\n");
                sb.append("--------------------------------------------------------------------\n");
                sb.append(String.format("%-19s | %-22s | %5s | %-12s | %-6s | %s%n",
                        "Timestamp", "Station", "AQI", "Category", "Dom", "Temp/Hum"));
                int limit = Math.min(20, readings.size());
                for (int i = 0; i < limit; i++) {
                    PollutionReading r = readings.get(i);
                    MonitoringStation m = stationMap.get(r.getStationId());
                    String name = m != null ? m.getName() : ("Station #" + r.getStationId());
                    if (name.length() > 22) {
                        name = name.substring(0, 19) + "...";
                    }
                    sb.append(String.format("%-19s | %-22s | %5d | %-12s | %-6s | %.1fC / %.0f%%%n",
                            DateTimeUtil.formatDisplay(r.getRecordedAt()),
                            name,
                            r.getAqiValue(),
                            r.getAqiCategory().getLabel(),
                            r.getDominantPollutant().getDisplayName(),
                            r.getTemperature(),
                            r.getHumidity()));
                }
            } else {
                sb.append("\nNo readings match the selected filters.\n");
            }
            view.getPreviewArea().setText(sb.toString());
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleExport(boolean csv) {
        FileChooser chooser = new FileChooser();
        if (csv) {
            chooser.setTitle("Export Readings to CSV");
            chooser.setInitialFileName("aeroguard_readings_" + LocalDate.now() + ".csv");
            chooser.getExtensionFilters().add(new FileChooser.ExtensionFilter("CSV Files (*.csv)", "*.csv"));
        } else {
            chooser.setTitle("Export Executive Summary Report");
            chooser.setInitialFileName("aeroguard_summary_" + LocalDate.now() + ".txt");
            chooser.getExtensionFilters().add(new FileChooser.ExtensionFilter("Text Files (*.txt)", "*.txt"));
        }

        File file = chooser.showSaveDialog(view.getRoot().getScene().getWindow());
        if (file == null) {
            return;
        }

        try {
            MonitoringStation st = view.getStationCombo().getValue();
            Long stationId = st != null ? st.getId() : null;
            LocalDate from = view.getFromDatePicker().getValue();
            LocalDate to = view.getToDatePicker().getValue();

            int count = csv
                    ? services.getReportService().exportCsv(stationId, from, to, file.toPath())
                    : services.getReportService().exportTextSummary(stationId, from, to, file.toPath());
            setFeedback("Exported " + count + " records to " + file.getAbsolutePath(), false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void setFeedback(String msg, boolean error) {
        view.getFeedbackLabel().setText(msg);
        view.getFeedbackLabel().getStyleClass().removeAll("error-label", "success-label");
        view.getFeedbackLabel().getStyleClass().add(error ? "error-label" : "success-label");
    }
}
