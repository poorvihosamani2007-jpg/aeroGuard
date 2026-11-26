package com.aeroguard.ui.controller;

import com.aeroguard.config.AppConfig;
import com.aeroguard.config.DatabaseManager;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.SettingsView;
import com.aeroguard.util.ValidationUtil;
import javafx.scene.Node;

public class SettingsController implements ScreenController {

    private final SettingsView view;
    private final ServiceContainer services;
    private final Runnable onDataReset;

    public SettingsController(SettingsView view, ServiceContainer services, Runnable onDataReset) {
        this.view = view;
        this.services = services;
        this.onDataReset = onDataReset;
        wireEvents();
    }

    private void wireEvents() {
        view.getSaveSettingsButton().setOnAction(e -> handleSaveSettings());
        view.getTestMySqlButton().setOnAction(e -> handleTestMySql());
        view.getResetDemoDataButton().setOnAction(e -> handleResetDemoData());
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        view.getCampusNameField().setText(services.getSettingsService().getCampusName());
        view.getAlertThresholdField().setText(String.valueOf(services.getSettingsService().getAlertAqiThreshold()));
        view.getHotspotThresholdField().setText(String.valueOf(services.getSettingsService().getHotspotAqiThreshold()));
        view.getSimIntervalField().setText(String.valueOf(services.getSettingsService().getDefaultSimulationIntervalSec()));

        AppConfig cfg = AppConfig.getInstance();
        boolean isDemo = services.getRepositoryFactory().isDemoMode();
        view.getActiveStorageLabel().setText("Active Storage Backend: " + (isDemo
                ? "DEMO MODE (Persistent Local Files at ./" + cfg.getDemoDataDirectory() + ")"
                : "MYSQL JDBC (aeroguard_db)"));
        view.getDbUrlLabel().setText("Configured MySQL URL: " + cfg.getDbUrl());
        view.getDbUserLabel().setText("Configured MySQL User: " + (cfg.getDbUser().isBlank() ? "(Not set)" : cfg.getDbUser()));
        view.getResetDemoDataButton().setDisable(!isDemo);

        try {
            int stations = services.getStationService().getAllStations().size();
            int sensors = services.getSensorService().getAllSensors().size();
            int readings = services.getReadingService().getAllReadings().size();
            int alerts = services.getAlertService().getAllAlerts().size();
            view.getRecordCountsLabel().setText(String.format(
                    "Stored Records — Stations: %d  |  Sensors: %d  |  Readings: %d  |  Alerts: %d",
                    stations, sensors, readings, alerts));
        } catch (AeroGuardException e) {
            view.getRecordCountsLabel().setText("Unable to load record counts: " + e.getMessage());
        }
    }

    private void handleSaveSettings() {
        try {
            String campus = ValidationUtil.requireNonBlank(view.getCampusNameField().getText(), "Campus Name");
            int alertThr = ValidationUtil.parsePositiveInt(view.getAlertThresholdField().getText(), "Alert Threshold", 50, 450);
            int hotspotThr = ValidationUtil.parsePositiveInt(view.getHotspotThresholdField().getText(), "Hotspot Threshold", 50, 450);
            int simInterval = ValidationUtil.parsePositiveInt(view.getSimIntervalField().getText(), "Simulation Interval", 2, 120);

            services.getSettingsService().saveSettings(campus, alertThr, hotspotThr, simInterval);
            setFeedback(view.getSettingsFeedbackLabel(), "Settings saved and persisted successfully.", false);
        } catch (AeroGuardException e) {
            setFeedback(view.getSettingsFeedbackLabel(), e.getMessage(), true);
        }
    }

    private void handleTestMySql() {
        boolean ok = DatabaseManager.getInstance().testConnection();
        if (ok) {
            setFeedback(view.getDbFeedbackLabel(), "MySQL connection succeeded! Ready for AEROGUARD_STORAGE_MODE=MYSQL.", false);
        } else {
            setFeedback(view.getDbFeedbackLabel(),
                    "MySQL connection failed or credentials are not configured. Check .env / environment variables and MySQL service.",
                    true);
        }
    }

    private void handleResetDemoData() {
        if (!services.getRepositoryFactory().isDemoMode()) {
            return;
        }
        if (!AlertDialogUtil.confirm("Reset Demo Data",
                "Restore all local demo data files back to the original sample campus dataset?")) {
            return;
        }
        try {
            services.getSimulationService().stop();
            services.getRepositoryFactory().getDemoDataSeeder().resetAndSeed();
            refresh();
            if (onDataReset != null) {
                onDataReset.run();
            }
            setFeedback(view.getDbFeedbackLabel(), "Demo dataset reset to clean initial sample records.", false);
        } catch (AeroGuardException e) {
            setFeedback(view.getDbFeedbackLabel(), e.getMessage(), true);
        }
    }

    private void setFeedback(javafx.scene.control.Label label, String msg, boolean error) {
        label.setText(msg);
        label.getStyleClass().removeAll("error-label", "success-label");
        label.getStyleClass().add(error ? "error-label" : "success-label");
    }
}
