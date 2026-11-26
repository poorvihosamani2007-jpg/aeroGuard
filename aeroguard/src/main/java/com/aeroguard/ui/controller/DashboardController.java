package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.HealthRecommendation;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.DashboardView;
import com.aeroguard.util.DateTimeUtil;
import javafx.collections.FXCollections;
import javafx.scene.Node;
import javafx.scene.chart.XYChart;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class DashboardController implements ScreenController {

    private final DashboardView view;
    private final ServiceContainer services;

    public DashboardController(DashboardView view, ServiceContainer services) {
        this.view = view;
        this.services = services;
        view.getRefreshButton().setOnAction(e -> refresh());
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        try {
            String campusName = services.getSettingsService().getCampusName();
            view.getCampusBannerLabel().setText(campusName + " — Live Environmental Overview");

            List<MonitoringStation> stations = services.getStationService().getAllStations();
            List<Sensor> sensors = services.getSensorService().getAllSensors();
            List<PollutionAlert> activeAlerts = services.getAlertService().getActiveAlerts();

            long activeStationCount = stations.stream().filter(s -> s.getStatus() == StationStatus.ACTIVE).count();
            long onlineSensorCount = sensors.stream().filter(s -> s.getStatus() == SensorStatus.ONLINE).count();
            view.getInfraValue().setText(activeStationCount + " / " + onlineSensorCount);
            view.getInfraSub().setText("Active stations (" + stations.size() + " total) • Online sensors (" + sensors.size() + " total)");

            view.getActiveAlertsValue().setText(String.valueOf(activeAlerts.size()));
            view.getActiveAlertsValue().setStyle(activeAlerts.isEmpty()
                    ? "-fx-text-fill: #16A34A;" : "-fx-text-fill: #DC2626;");
            view.getActiveAlertsSub().setText(activeAlerts.isEmpty()
                    ? "No unresolved warnings"
                    : "Highest active AQI: " + activeAlerts.stream().mapToInt(PollutionAlert::getAqiValue).max().orElse(0));

            List<DashboardView.StationSnapshotRow> rows = new ArrayList<>();
            XYChart.Series<String, Number> barSeries = new XYChart.Series<>();

            int sumLatestAqi = 0;
            int countedStations = 0;
            MonitoringStation worstStation = null;
            PollutionReading worstReading = null;

            for (MonitoringStation st : stations) {
                Optional<PollutionReading> latestOpt = services.getReadingService().getLatestReadingForStation(st.getId());
                if (latestOpt.isPresent()) {
                    PollutionReading r = latestOpt.get();
                    sumLatestAqi += r.getAqiValue();
                    countedStations++;
                    if (worstReading == null || r.getAqiValue() > worstReading.getAqiValue()) {
                        worstReading = r;
                        worstStation = st;
                    }
                    rows.add(new DashboardView.StationSnapshotRow(
                            st.getName(),
                            st.getZone(),
                            st.getStatus().getDisplayName(),
                            r.getAqiValue(),
                            r.getAqiCategory().getLabel(),
                            r.getAqiCategory().getHexColor(),
                            r.getDominantPollutant().getDisplayName(),
                            String.format("%.1f C / %.0f%%", r.getTemperature(), r.getHumidity()),
                            DateTimeUtil.formatShort(r.getRecordedAt())
                    ));
                    barSeries.getData().add(new XYChart.Data<>(st.getStationCode(), r.getAqiValue()));
                } else {
                    rows.add(new DashboardView.StationSnapshotRow(
                            st.getName(), st.getZone(), st.getStatus().getDisplayName(),
                            0, "No Data", "#64748B", "-", "-", "-"
                    ));
                }
            }

            view.getStationTable().setItems(FXCollections.observableArrayList(rows));
            view.getStationAqiBarChart().getData().setAll(barSeries);

            if (countedStations > 0) {
                int avgAqi = (int) Math.round((double) sumLatestAqi / countedStations);
                AQICategory avgCat = AQICategory.fromAqi(avgAqi);
                view.getAvgAqiValue().setText(String.valueOf(avgAqi));
                view.getAvgAqiValue().setStyle("-fx-text-fill: " + avgCat.getHexColor() + ";");
                view.getAvgAqiSub().setText("Category: " + avgCat.getLabel() + " across " + countedStations + " stations");
            } else {
                view.getAvgAqiValue().setText("-");
                view.getAvgAqiValue().setStyle("");
                view.getAvgAqiSub().setText("Record or simulate readings to compute AQI");
            }

            if (worstStation != null && worstReading != null) {
                view.getWorstStationValue().setText("AQI " + worstReading.getAqiValue());
                view.getWorstStationValue().setStyle("-fx-text-fill: " + worstReading.getAqiCategory().getHexColor() + ";");
                view.getWorstStationSub().setText(worstStation.getName() + " (" + worstReading.getAqiCategory().getLabel() + ")");
                updateAdvisory(worstReading.getAqiCategory(), worstReading.getDominantPollutant(), worstStation.getName());
            } else {
                view.getWorstStationValue().setText("-");
                view.getWorstStationSub().setText("No active measurements");
                updateAdvisory(AQICategory.GOOD, PollutantType.PM2_5, "Campus");
            }

            // Recent 14-day daily AQI trend
            Map<String, Double> trend = services.getAnalyticsService()
                    .computeDailyAqiTrend(null, LocalDate.now().minusDays(14), LocalDate.now());
            XYChart.Series<String, Number> lineSeries = new XYChart.Series<>();
            for (Map.Entry<String, Double> entry : trend.entrySet()) {
                lineSeries.getData().add(new XYChart.Data<>(entry.getKey(), entry.getValue()));
            }
            view.getAqiTrendLineChart().getData().setAll(lineSeries);

        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Dashboard Refresh Failed", e.getMessage());
        }
    }

    private void updateAdvisory(AQICategory category, PollutantType dominant, String stationName) {
        HealthRecommendation rec = services.getRecommendationProvider().getRecommendation(category, dominant);
        view.getAdvisoryHeadline().setText("[" + category.getLabel().toUpperCase() + " — Focus: " + stationName + "] " + rec.getHeadline());
        view.getAdvisoryHeadline().setStyle("-fx-font-size: 14px; -fx-font-weight: bold; -fx-text-fill: " + category.getHexColor() + ";");
        view.getAdvisoryGeneral().setText("General Public: " + rec.getGeneralPublicAdvice());
        view.getAdvisorySensitive().setText("Sensitive Groups: " + rec.getSensitiveGroupsAdvice());
        view.getAdvisoryAction().setText("Campus / Community Action: " + rec.getEnvironmentalAction());
        view.getAdvisoryTip().setText("Dominant Pollutant Guidance (" + dominant.getDisplayName() + "): " + rec.getPollutantSpecificTip());
    }
}
