package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.HotspotSummary;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.HotspotView;
import javafx.collections.FXCollections;
import javafx.scene.Node;
import javafx.scene.chart.XYChart;

import java.util.List;

public class HotspotController implements ScreenController {

    private final HotspotView view;
    private final ServiceContainer services;

    public HotspotController(HotspotView view, ServiceContainer services) {
        this.view = view;
        this.services = services;
        view.getWindowCombo().setOnAction(e -> refresh());
        view.getRefreshButton().setOnAction(e -> refresh());
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        try {
            int days = resolveDays(view.getWindowCombo().getValue());
            List<HotspotSummary> hotspots = services.getHotspotDetectionService().detectHotspots(days);
            view.getHotspotTable().setItems(FXCollections.observableArrayList(hotspots));

            XYChart.Series<String, Number> series = new XYChart.Series<>();
            for (HotspotSummary hs : hotspots) {
                series.getData().add(new XYChart.Data<>(hs.getStationName(), hs.getHotspotScore()));
            }
            view.getHotspotBarChart().getData().setAll(series);

            if (hotspots.isEmpty()) {
                view.getTopHotspotBanner().setText("No readings found in the selected time window.");
            } else {
                HotspotSummary top = hotspots.get(0);
                view.getTopHotspotBanner().setText(String.format(
                        "#1 Priority Hotspot: %s (%s) — Score %.1f [%s] | Avg AQI: %.1f | Peak AQI: %d | Primary: %s",
                        top.getStationName(), top.getZone(), top.getHotspotScore(), top.getRiskLevel(),
                        top.getAverageAqi(), top.getPeakAqi(), top.getPrimaryPollutant().getDisplayName()));
            }
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Hotspot Detection Error", e.getMessage());
        }
    }

    private int resolveDays(String label) {
        if ("Last 24 Hours".equals(label)) {
            return 1;
        } else if ("Last 7 Days".equals(label)) {
            return 7;
        } else if ("Last 30 Days".equals(label)) {
            return 30;
        }
        return 0;
    }
}
