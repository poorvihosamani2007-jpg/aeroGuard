package com.aeroguard.ui.view;

import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.TextField;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

public class SettingsView {

    private final HBox root;

    // Application Settings Form
    private final TextField campusNameField;
    private final TextField alertThresholdField;
    private final TextField hotspotThresholdField;
    private final TextField simIntervalField;
    private final Button saveSettingsButton;
    private final Label settingsFeedbackLabel;

    // Database & Storage Info
    private final Label activeStorageLabel;
    private final Label dbUrlLabel;
    private final Label dbUserLabel;
    private final Label recordCountsLabel;
    private final Button testMySqlButton;
    private final Button resetDemoDataButton;
    private final Label dbFeedbackLabel;

    public SettingsView() {
        root = new HBox(16);

        // Left: App settings
        VBox leftCard = new VBox(12);
        leftCard.getStyleClass().add("card");
        HBox.setHgrow(leftCard, Priority.ALWAYS);

        Label leftTitle = new Label("Application & Alert Threshold Settings");
        leftTitle.getStyleClass().add("section-title");

        GridPane grid = new GridPane();
        grid.setHgap(12);
        grid.setVgap(12);

        campusNameField = new TextField();
        campusNameField.setPrefWidth(280);
        alertThresholdField = new TextField();
        hotspotThresholdField = new TextField();
        simIntervalField = new TextField();

        grid.add(new Label("Campus / Community Name:"), 0, 0);
        grid.add(campusNameField, 1, 0);
        grid.add(new Label("Auto-Alert AQI Threshold (50-450):"), 0, 1);
        grid.add(alertThresholdField, 1, 1);
        grid.add(new Label("Hotspot Exceedance AQI (50-450):"), 0, 2);
        grid.add(hotspotThresholdField, 1, 2);
        grid.add(new Label("Default Simulator Interval (sec):"), 0, 3);
        grid.add(simIntervalField, 1, 3);

        saveSettingsButton = new Button("Save Configuration");
        saveSettingsButton.getStyleClass().add("btn-primary");
        settingsFeedbackLabel = new Label();
        settingsFeedbackLabel.setWrapText(true);

        leftCard.getChildren().addAll(leftTitle, grid, saveSettingsButton, settingsFeedbackLabel);

        // Right: Database & Storage Management
        VBox rightCard = new VBox(12);
        rightCard.getStyleClass().add("card");
        HBox.setHgrow(rightCard, Priority.ALWAYS);

        Label rightTitle = new Label("Storage & MySQL Database Diagnostics");
        rightTitle.getStyleClass().add("section-title");

        activeStorageLabel = new Label();
        activeStorageLabel.setStyle("-fx-font-weight: bold; -fx-font-size: 13px;");
        dbUrlLabel = new Label();
        dbUrlLabel.setWrapText(true);
        dbUserLabel = new Label();
        recordCountsLabel = new Label();
        recordCountsLabel.setWrapText(true);

        Label envNote = new Label(
                "To switch from Demo Mode to MySQL: run database/init.sql in MySQL, set AEROGUARD_STORAGE_MODE=MYSQL, "
                        + "AEROGUARD_DB_URL, AEROGUARD_DB_USER, and AEROGUARD_DB_PASSWORD in your environment or .env file, then restart.");
        envNote.getStyleClass().add("muted-label");
        envNote.setWrapText(true);

        testMySqlButton = new Button("Test MySQL Connection");
        testMySqlButton.getStyleClass().add("btn-secondary");
        resetDemoDataButton = new Button("Reset Demo Sample Data");
        resetDemoDataButton.getStyleClass().add("btn-danger");

        HBox btnRow = new HBox(10, testMySqlButton, resetDemoDataButton);
        btnRow.setAlignment(Pos.CENTER_LEFT);

        dbFeedbackLabel = new Label();
        dbFeedbackLabel.setWrapText(true);

        rightCard.getChildren().addAll(
                rightTitle, activeStorageLabel, dbUrlLabel, dbUserLabel,
                recordCountsLabel, envNote, btnRow, dbFeedbackLabel);

        root.getChildren().addAll(leftCard, rightCard);
    }

    public HBox getRoot() { return root; }
    public TextField getCampusNameField() { return campusNameField; }
    public TextField getAlertThresholdField() { return alertThresholdField; }
    public TextField getHotspotThresholdField() { return hotspotThresholdField; }
    public TextField getSimIntervalField() { return simIntervalField; }
    public Button getSaveSettingsButton() { return saveSettingsButton; }
    public Label getSettingsFeedbackLabel() { return settingsFeedbackLabel; }
    public Label getActiveStorageLabel() { return activeStorageLabel; }
    public Label getDbUrlLabel() { return dbUrlLabel; }
    public Label getDbUserLabel() { return dbUserLabel; }
    public Label getRecordCountsLabel() { return recordCountsLabel; }
    public Button getTestMySqlButton() { return testMySqlButton; }
    public Button getResetDemoDataButton() { return resetDemoDataButton; }
    public Label getDbFeedbackLabel() { return dbFeedbackLabel; }
}
