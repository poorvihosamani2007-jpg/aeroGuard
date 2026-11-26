package com.aeroguard.ui.controller;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.User;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.service.simulation.SensorSimulationService;
import com.aeroguard.ui.NavigationManager;
import com.aeroguard.ui.view.AlertView;
import com.aeroguard.ui.view.AnalyticsView;
import com.aeroguard.ui.view.DashboardView;
import com.aeroguard.ui.view.HotspotView;
import com.aeroguard.ui.view.MainLayoutView;
import com.aeroguard.ui.view.ReadingView;
import com.aeroguard.ui.view.ReportView;
import com.aeroguard.ui.view.SensorView;
import com.aeroguard.ui.view.SettingsView;
import com.aeroguard.ui.view.SimulationView;
import com.aeroguard.ui.view.StationView;
import javafx.application.Platform;
import javafx.scene.control.Button;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * Coordinates sidebar navigation, role-based visibility, live simulator status badge,
 * and automatic UI refresh when background readings arrive.
 */
public class MainLayoutController {

    private final MainLayoutView view;
    private final ServiceContainer services;
    private final NavigationManager navigationManager;
    private final User currentUser;
    private final Map<String, ScreenController> screens = new HashMap<>();
    private final Map<String, String> titles = new HashMap<>();
    private String activeKey = "DASHBOARD";
    private final SensorSimulationService.SimulationListener simListener;

    public MainLayoutController(MainLayoutView view, ServiceContainer services,
                                NavigationManager navigationManager, User currentUser) {
        this.view = view;
        this.services = services;
        this.navigationManager = navigationManager;
        this.currentUser = currentUser;

        initHeader();
        initScreens();
        applyRolePermissions();
        wireNavigation();

        this.simListener = new SensorSimulationService.SimulationListener() {
            @Override
            public void onReadingGenerated(MonitoringStation station, PollutionReading reading, PollutionAlert alert) {
                Platform.runLater(() -> {
                    updateSimulatorBadge();
                    if ("DASHBOARD".equals(activeKey) || "READINGS".equals(activeKey)
                            || "ALERTS".equals(activeKey) || "HOTSPOTS".equals(activeKey)) {
                        ScreenController ctrl = screens.get(activeKey);
                        if (ctrl != null) {
                            ctrl.refresh();
                        }
                    }
                });
            }

            @Override
            public void onSimulationError(String errorMessage) {
                Platform.runLater(MainLayoutController.this::updateSimulatorBadge);
            }
        };
        services.getSimulationService().addListener(simListener);

        navigateTo("DASHBOARD");
    }

    private void initHeader() {
        view.setUserHeader(currentUser.getFullName(), currentUser.getRole().getDisplayName());
        view.setStorageModeBadge(services.getRepositoryFactory().isDemoMode());
        updateSimulatorBadge();
    }

    private void initScreens() {
        titles.put("DASHBOARD", "Air Quality Dashboard");
        titles.put("STATIONS", "Monitoring Stations");
        titles.put("SENSORS", "Sensor Inventory & Calibration");
        titles.put("READINGS", "Pollution Readings");
        titles.put("ALERTS", "Pollution Alerts & Advisories");
        titles.put("ANALYTICS", "Historical Pollution Analytics");
        titles.put("HOTSPOTS", "Pollution Hotspot Detection");
        titles.put("SIMULATION", "Background Sensor Simulator");
        titles.put("REPORTS", "Reports & CSV Export");
        titles.put("SETTINGS", "Settings & Database Management");

        screens.put("DASHBOARD", new DashboardController(new DashboardView(), services));
        screens.put("STATIONS", new StationController(new StationView(), services, currentUser));
        screens.put("SENSORS", new SensorController(new SensorView(), services, currentUser));
        screens.put("READINGS", new ReadingController(new ReadingView(), services, currentUser));
        screens.put("ALERTS", new AlertController(new AlertView(), services, currentUser));
        screens.put("ANALYTICS", new AnalyticsController(new AnalyticsView(), services));
        screens.put("HOTSPOTS", new HotspotController(new HotspotView(), services));
        screens.put("SIMULATION", new SimulationController(new SimulationView(), services, this::updateSimulatorBadge));
        screens.put("REPORTS", new ReportController(new ReportView(), services));
        screens.put("SETTINGS", new SettingsController(new SettingsView(), services, this::refreshActiveScreen));
    }

    private void applyRolePermissions() {
        Set<String> allowed = currentUser.getAllowedViews();
        for (Map.Entry<String, Button> entry : view.getNavButtons().entrySet()) {
            boolean visible = allowed.contains(entry.getKey());
            entry.getValue().setVisible(visible);
            entry.getValue().setManaged(visible);
        }
    }

    private void wireNavigation() {
        for (Map.Entry<String, Button> entry : view.getNavButtons().entrySet()) {
            String key = entry.getKey();
            entry.getValue().setOnAction(e -> navigateTo(key));
        }

        view.getLogoutButton().setOnAction(e -> {
            services.getSimulationService().removeListener(simListener);
            services.getSimulationService().stop();
            services.getAuthService().logout();
            navigationManager.showLoginScreen();
        });
    }

    public void navigateTo(String key) {
        ScreenController controller = screens.get(key);
        if (controller == null) {
            return;
        }
        activeKey = key;
        view.setActiveNav(key, titles.getOrDefault(key, key));
        view.setContent(controller.getViewNode());
        controller.refresh();
        updateSimulatorBadge();
    }

    private void refreshActiveScreen() {
        ScreenController controller = screens.get(activeKey);
        if (controller != null) {
            controller.refresh();
        }
    }

    private void updateSimulatorBadge() {
        SensorSimulationService sim = services.getSimulationService();
        view.setSimulatorStatus(sim.isRunning(), sim.getCurrentScenario().getDisplayName());
    }
}
