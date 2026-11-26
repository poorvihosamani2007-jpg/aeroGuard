package com.aeroguard.ui.view;

import com.aeroguard.model.enums.SimulationScenario;
import javafx.collections.FXCollections;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.Spinner;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

public class SimulationView {

    private final VBox root;
    private final ComboBox<SimulationScenario> scenarioCombo;
    private final Spinner<Integer> intervalSpinner;
    private final Button startButton;
    private final Button stopButton;
    private final Button singleTickButton;
    private final Button clearLogButton;
    private final Label statusLabel;
    private final Label counterLabel;
    private final ListView<String> liveFeedList;

    public SimulationView() {
        root = new VBox(14);

        VBox controlCard = new VBox(12);
        controlCard.getStyleClass().add("card");

        Label title = new Label("Multithreaded Sensor Data Simulator (ScheduledExecutorService)");
        title.getStyleClass().add("section-title");

        Label desc = new Label(
                "Generates live readings across active monitoring stations on a background daemon thread without freezing the JavaFX UI. "
                        + "Every generated reading is validated, scored for AQI, persisted, and checked for automatic pollution alerts.");
        desc.getStyleClass().add("muted-label");
        desc.setWrapText(true);

        scenarioCombo = new ComboBox<>(FXCollections.observableArrayList(SimulationScenario.values()));
        scenarioCombo.setValue(SimulationScenario.NORMAL);
        scenarioCombo.setPrefWidth(240);

        intervalSpinner = new Spinner<>(2, 60, 5);
        intervalSpinner.setPrefWidth(85);
        intervalSpinner.setEditable(true);

        startButton = new Button("Start Background Simulation");
        startButton.getStyleClass().add("btn-primary");
        stopButton = new Button("Stop Simulation");
        stopButton.getStyleClass().add("btn-danger");
        stopButton.setDisable(true);
        singleTickButton = new Button("Generate 1 Reading Now");
        singleTickButton.getStyleClass().add("btn-warning");

        HBox controlsRow = new HBox(10,
                new Label("Scenario:"), scenarioCombo,
                new Label("Interval (sec):"), intervalSpinner,
                startButton, stopButton, singleTickButton);
        controlsRow.setAlignment(Pos.CENTER_LEFT);

        statusLabel = new Label("Status: IDLE");
        statusLabel.setStyle("-fx-font-weight: bold; -fx-text-fill: #475569;");
        counterLabel = new Label("Generated Readings (this session): 0");
        counterLabel.getStyleClass().add("muted-label");

        HBox statusRow = new HBox(20, statusLabel, counterLabel);
        statusRow.setAlignment(Pos.CENTER_LEFT);

        controlCard.getChildren().addAll(title, desc, controlsRow, statusRow);

        // Live Feed Card
        VBox feedCard = new VBox(10);
        feedCard.getStyleClass().add("card");
        VBox.setVgrow(feedCard, Priority.ALWAYS);

        HBox feedHeader = new HBox(10);
        feedHeader.setAlignment(Pos.CENTER_LEFT);
        Label feedTitle = new Label("Live Telemetry Stream");
        feedTitle.getStyleClass().add("section-title");
        HBox.setHgrow(feedTitle, Priority.ALWAYS);
        clearLogButton = new Button("Clear Feed");
        clearLogButton.getStyleClass().add("btn-secondary");
        feedHeader.getChildren().addAll(feedTitle, clearLogButton);

        liveFeedList = new ListView<>();
        VBox.setVgrow(liveFeedList, Priority.ALWAYS);

        feedCard.getChildren().addAll(feedHeader, liveFeedList);
        root.getChildren().addAll(controlCard, feedCard);
    }

    public VBox getRoot() { return root; }
    public ComboBox<SimulationScenario> getScenarioCombo() { return scenarioCombo; }
    public Spinner<Integer> getIntervalSpinner() { return intervalSpinner; }
    public Button getStartButton() { return startButton; }
    public Button getStopButton() { return stopButton; }
    public Button getSingleTickButton() { return singleTickButton; }
    public Button getClearLogButton() { return clearLogButton; }
    public Label getStatusLabel() { return statusLabel; }
    public Label getCounterLabel() { return counterLabel; }
    public ListView<String> getLiveFeedList() { return liveFeedList; }
}
