package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.StationAnalytics;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.AnalyticsView;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.scene.Node;
import javafx.scene.chart.PieChart;
import javafx.scene.chart.XYChart;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public class AnalyticsController implements ScreenController {

    private final AnalyticsView view;
    private final ServiceContainer services;

    public AnalyticsController(AnalyticsView view, ServiceContainer services) {
        this.view = view;
        this.services = services;
        view.getFromDatePicker().setValue(LocalDate.now().minusDays(30));
        view.getToDatePicker().setValue(LocalDate.now());
        wireEvents();
    }

    private void wireEvents() {
        view.getApplyButton().setOnAction(e -> loadAnalytics());
        view.getResetButton().setOnAction(e -> {
            view.getStationCombo().setValue(null);
            view.getFromDatePicker().setValue(LocalDate.now().minusDays(30));
            view.getToDatePicker().setValue(LocalDate.now());
            loadAnalytics();
        });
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
            loadAnalytics();
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Analytics Error", e.getMessage());
        }
    }

    private void loadAnalytics() {
        try {
            MonitoringStation selectedStation = view.getStationCombo().getValue();
            Long stationId = selectedStation != null ? selectedStation.getId() : null;
            LocalDate from = view.getFromDatePicker().getValue();
            LocalDate to = view.getToDatePicker().getValue();

            List<PollutionReading> filteredReadings = services.getReadingService().getReadings(stationId, from, to);
            double overallAvg = filteredReadings.stream().mapToInt(PollutionReading::getAqiValue).average().orElse(0.0);
            int maxAqi = filteredReadings.stream().mapToInt(PollutionReading::getAqiValue).max().orElse(0);
            view.getSummaryLabel().setText(String.format(
                    "Analyzed %d readings | Overall Avg AQI: %.1f | Peak AQI: %d",
                    filteredReadings.size(), overallAvg, maxAqi));

            // 1. Trend LineChart
            Map<String, Double> trend = services.getAnalyticsService().computeDailyAqiTrend(stationId, from, to);
            XYChart.Series<String, Number> lineSeries = new XYChart.Series<>();
            for (Map.Entry<String, Double> entry : trend.entrySet()) {
                lineSeries.getData().add(new XYChart.Data<>(entry.getKey(), entry.getValue()));
            }
            view.getTrendLineChart().getData().setAll(lineSeries);

            // 2. Station Comparison BarChart & Table
            List<StationAnalytics> comparisons = services.getAnalyticsService().computeStationComparisons(from, to);
            view.getComparisonTable().setItems(FXCollections.observableArrayList(comparisons));
            XYChart.Series<String, Number> barSeries = new XYChart.Series<>();
            for (StationAnalytics sa : comparisons) {
                barSeries.getData().add(new XYChart.Data<>(sa.getStationName(), sa.getAvgAqi()));
            }
            view.getStationComparisonChart().getData().setAll(barSeries);

            // 3. AQI Category PieChart
            Map<AQICategory, Integer> catDist = services.getAnalyticsService()
                    .computeCategoryDistribution(filteredReadings);
            ObservableList<PieChart.Data> catSlices = FXCollections.observableArrayList();
            for (Map.Entry<AQICategory, Integer> e : catDist.entrySet()) {
                if (e.getValue() > 0) {
                    catSlices.add(new PieChart.Data(e.getKey().getLabel() + " (" + e.getValue() + ")", e.getValue()));
                }
            }
            view.getCategoryPieChart().setData(catSlices);

            // 4. Dominant Pollutant PieChart
            Map<PollutantType, Integer> domDist = services.getAnalyticsService()
                    .computeDominantPollutantDistribution(filteredReadings);
            ObservableList<PieChart.Data> domSlices = FXCollections.observableArrayList();
            for (Map.Entry<PollutantType, Integer> e : domDist.entrySet()) {
                if (e.getValue() > 0) {
                    domSlices.add(new PieChart.Data(e.getKey().getDisplayName() + " (" + e.getValue() + ")", e.getValue()));
                }
            }
            view.getDominantPollutantPieChart().setData(domSlices);

        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Analytics Error", e.getMessage());
        }
    }
}
