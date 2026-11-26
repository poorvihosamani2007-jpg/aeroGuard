package com.aeroguard.ui.controller;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.SimulationScenario;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.service.simulation.SensorSimulationService;
import com.aeroguard.ui.view.SimulationView;
import com.aeroguard.util.DateTimeUtil;
import javafx.application.Platform;
import javafx.scene.Node;

public class SimulationController implements ScreenController {

    private final SimulationView view;
    private final ServiceContainer services;
    private final Runnable onStatusChanged;

    public SimulationController(SimulationView view, ServiceContainer services, Runnable onStatusChanged) {
        this.view = view;
        this.services = services;
        this.onStatusChanged = onStatusChanged;

        int defaultInterval = services.getSettingsService().getDefaultSimulationIntervalSec();
        view.getIntervalSpinner().getValueFactory().setValue(defaultInterval);

        wireEvents();
        registerListener();
    }

    private void wireEvents() {
        view.getStartButton().setOnAction(e -> {
            SimulationScenario scenario = view.getScenarioCombo().getValue();
            int interval = view.getIntervalSpinner().getValue();
            services.getSimulationService().start(scenario, interval);
            syncControls();
            if (onStatusChanged != null) {
                onStatusChanged.run();
            }
        });

        view.getStopButton().setOnAction(e -> {
            services.getSimulationService().stop();
            syncControls();
            if (onStatusChanged != null) {
                onStatusChanged.run();
            }
        });

        view.getSingleTickButton().setOnAction(e -> {
            SimulationScenario scenario = view.getScenarioCombo().getValue();
            services.getSimulationService().triggerManualBurst(scenario);
        });

        view.getClearLogButton().setOnAction(e -> view.getLiveFeedList().getItems().clear());
    }

    private void registerListener() {
        services.getSimulationService().addListener(new SensorSimulationService.SimulationListener() {
            @Override
            public void onReadingGenerated(MonitoringStation station, PollutionReading reading, PollutionAlert alert) {
                Platform.runLater(() -> {
                    String alertTag = alert != null
                            ? "  |  ALERT TRIGGERED [" + alert.getSeverity().getLabel() + "]"
                            : "";
                    String line = String.format("[%s] %s — AQI: %d (%s) | Dom: %s | PM2.5: %.1f | PM10: %.1f | %.1fC %.0f%%%s",
                            DateTimeUtil.formatDisplay(reading.getRecordedAt()),
                            station.getName(),
                            reading.getAqiValue(),
                            reading.getAqiCategory().getLabel(),
                            reading.getDominantPollutant().getDisplayName(),
                            reading.getPm25(),
                            reading.getPm10(),
                            reading.getTemperature(),
                            reading.getHumidity(),
                            alertTag);
                    view.getLiveFeedList().getItems().add(0, line);
                    if (view.getLiveFeedList().getItems().size() > 150) {
                        view.getLiveFeedList().getItems().remove(150);
                    }
                    syncControls();
                });
            }

            @Override
            public void onSimulationError(String errorMessage) {
                Platform.runLater(() -> view.getLiveFeedList().getItems().add(0, "[ERROR] " + errorMessage));
            }
        });
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        syncControls();
    }

    private void syncControls() {
        SensorSimulationService sim = services.getSimulationService();
        boolean running = sim.isRunning();
        view.getStartButton().setDisable(running);
        view.getStopButton().setDisable(!running);
        view.getCounterLabel().setText("Generated Readings (this session): " + sim.getGeneratedCount());
        if (running) {
            view.getStatusLabel().setText("Status: RUNNING (" + sim.getCurrentScenario().getDisplayName()
                    + " every " + sim.getCurrentIntervalSec() + "s)");
            view.getStatusLabel().setStyle("-fx-font-weight: bold; -fx-text-fill: #15803D;");
        } else {
            view.getStatusLabel().setText("Status: IDLE");
            view.getStatusLabel().setStyle("-fx-font-weight: bold; -fx-text-fill: #475569;");
        }
    }
}
