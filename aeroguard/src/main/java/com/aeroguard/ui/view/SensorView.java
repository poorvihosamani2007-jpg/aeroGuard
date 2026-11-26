package com.aeroguard.ui.view;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;
import com.aeroguard.util.DateTimeUtil;
import javafx.beans.property.SimpleLongProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.collections.FXCollections;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

import java.util.HashMap;
import java.util.Map;

public class SensorView {

    private final HBox root;
    private final ComboBox<MonitoringStation> filterStationCombo;
    private final Button resetFilterButton;
    private final TableView<Sensor> sensorTable;

    private final ComboBox<MonitoringStation> stationCombo;
    private final TextField codeField;
    private final TextField modelField;
    private final ComboBox<PollutantType> pollutantCombo;
    private final ComboBox<SensorType> typeCombo;
    private final ComboBox<SensorStatus> statusCombo;
    private final Button addButton;
    private final Button updateButton;
    private final Button calibrateButton;
    private final Button deleteButton;
    private final Button clearButton;
    private final Label feedbackLabel;

    private Map<Long, String> stationNameLookup = new HashMap<>();

    public SensorView() {
        root = new HBox(16);

        // Left table panel
        VBox leftPane = new VBox(12);
        leftPane.getStyleClass().add("card");
        HBox.setHgrow(leftPane, Priority.ALWAYS);

        HBox filterBar = new HBox(10);
        filterBar.setAlignment(Pos.CENTER_LEFT);
        filterStationCombo = new ComboBox<>();
        filterStationCombo.setPromptText("Filter by station...");
        filterStationCombo.setPrefWidth(260);
        resetFilterButton = new Button("All Stations");
        resetFilterButton.getStyleClass().add("btn-secondary");
        filterBar.getChildren().addAll(new Label("Station Filter:"), filterStationCombo, resetFilterButton);

        sensorTable = new TableView<>();
        sensorTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);
        VBox.setVgrow(sensorTable, Priority.ALWAYS);

        TableColumn<Sensor, Number> colId = new TableColumn<>("ID");
        colId.setCellValueFactory(d -> new SimpleLongProperty(d.getValue().getId()));
        colId.setMaxWidth(55);

        TableColumn<Sensor, String> colCode = new TableColumn<>("Sensor Code");
        colCode.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getSensorCode()));

        TableColumn<Sensor, String> colStation = new TableColumn<>("Station");
        colStation.setCellValueFactory(d -> new SimpleStringProperty(
                stationNameLookup.getOrDefault(d.getValue().getStationId(), "Station #" + d.getValue().getStationId())));

        TableColumn<Sensor, String> colModel = new TableColumn<>("Model");
        colModel.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getModelName()));

        TableColumn<Sensor, String> colType = new TableColumn<>("Sensor Type");
        colType.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getSensorType().name()));

        TableColumn<Sensor, String> colPollutant = new TableColumn<>("Pollutant");
        colPollutant.setCellValueFactory(d -> new SimpleStringProperty(
                d.getValue().getMeasuredPollutant().getDisplayName() + " (" + d.getValue().getUnit() + ")"));

        TableColumn<Sensor, String> colStatus = new TableColumn<>("Status");
        colStatus.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStatus().getDisplayName()));

        TableColumn<Sensor, String> colCal = new TableColumn<>("Last Calibrated");
        colCal.setCellValueFactory(d -> new SimpleStringProperty(DateTimeUtil.formatShort(d.getValue().getLastCalibratedAt())));

        sensorTable.getColumns().addAll(colId, colCode, colStation, colModel, colType, colPollutant, colStatus, colCal);
        leftPane.getChildren().addAll(filterBar, sensorTable);

        // Right CRUD form
        VBox formCard = new VBox(12);
        formCard.getStyleClass().add("card");
        formCard.setPrefWidth(350);
        formCard.setMinWidth(330);

        Label formTitle = new Label("Sensor Configuration");
        formTitle.getStyleClass().add("section-title");

        GridPane grid = new GridPane();
        grid.setHgap(10);
        grid.setVgap(10);

        stationCombo = new ComboBox<>();
        stationCombo.setMaxWidth(Double.MAX_VALUE);
        codeField = new TextField();
        codeField.setPromptText("e.g., SNS-PM25-09");
        modelField = new TextField();
        modelField.setPromptText("e.g., Sensirion SPS30");
        pollutantCombo = new ComboBox<>(FXCollections.observableArrayList(PollutantType.values()));
        pollutantCombo.setValue(PollutantType.PM2_5);
        pollutantCombo.setMaxWidth(Double.MAX_VALUE);
        typeCombo = new ComboBox<>(FXCollections.observableArrayList(SensorType.values()));
        typeCombo.setValue(SensorType.PARTICULATE);
        typeCombo.setMaxWidth(Double.MAX_VALUE);
        statusCombo = new ComboBox<>(FXCollections.observableArrayList(SensorStatus.values()));
        statusCombo.setValue(SensorStatus.ONLINE);
        statusCombo.setMaxWidth(Double.MAX_VALUE);

        grid.add(new Label("Station:"), 0, 0);
        grid.add(stationCombo, 1, 0);
        grid.add(new Label("Sensor Code:"), 0, 1);
        grid.add(codeField, 1, 1);
        grid.add(new Label("Model Name:"), 0, 2);
        grid.add(modelField, 1, 2);
        grid.add(new Label("Pollutant:"), 0, 3);
        grid.add(pollutantCombo, 1, 3);
        grid.add(new Label("Sensor Type:"), 0, 4);
        grid.add(typeCombo, 1, 4);
        grid.add(new Label("Status:"), 0, 5);
        grid.add(statusCombo, 1, 5);

        feedbackLabel = new Label();
        feedbackLabel.setWrapText(true);

        addButton = new Button("Add Sensor");
        addButton.getStyleClass().add("btn-primary");
        updateButton = new Button("Update");
        updateButton.getStyleClass().add("btn-warning");
        calibrateButton = new Button("Calibrate Selected");
        calibrateButton.getStyleClass().add("btn-primary");
        deleteButton = new Button("Delete");
        deleteButton.getStyleClass().add("btn-danger");
        clearButton = new Button("Clear");
        clearButton.getStyleClass().add("btn-secondary");

        HBox row1 = new HBox(8, addButton, updateButton);
        HBox row2 = new HBox(8, deleteButton, clearButton);
        for (Button b : new Button[]{addButton, updateButton, calibrateButton, deleteButton, clearButton}) {
            b.setMaxWidth(Double.MAX_VALUE);
        }
        HBox.setHgrow(addButton, Priority.ALWAYS);
        HBox.setHgrow(updateButton, Priority.ALWAYS);
        HBox.setHgrow(deleteButton, Priority.ALWAYS);
        HBox.setHgrow(clearButton, Priority.ALWAYS);

        formCard.getChildren().addAll(formTitle, grid, feedbackLabel, row1, calibrateButton, row2);
        root.getChildren().addAll(leftPane, formCard);
    }

    public void setStationNameLookup(Map<Long, String> lookup) {
        this.stationNameLookup = lookup;
        sensorTable.refresh();
    }

    public HBox getRoot() { return root; }
    public ComboBox<MonitoringStation> getFilterStationCombo() { return filterStationCombo; }
    public Button getResetFilterButton() { return resetFilterButton; }
    public TableView<Sensor> getSensorTable() { return sensorTable; }
    public ComboBox<MonitoringStation> getStationCombo() { return stationCombo; }
    public TextField getCodeField() { return codeField; }
    public TextField getModelField() { return modelField; }
    public ComboBox<PollutantType> getPollutantCombo() { return pollutantCombo; }
    public ComboBox<SensorType> getTypeCombo() { return typeCombo; }
    public ComboBox<SensorStatus> getStatusCombo() { return statusCombo; }
    public Button getAddButton() { return addButton; }
    public Button getUpdateButton() { return updateButton; }
    public Button getCalibrateButton() { return calibrateButton; }
    public Button getDeleteButton() { return deleteButton; }
    public Button getClearButton() { return clearButton; }
    public Label getFeedbackLabel() { return feedbackLabel; }
}
