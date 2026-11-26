package com.aeroguard.ui.view;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.util.DateTimeUtil;
import javafx.beans.property.SimpleDoubleProperty;
import javafx.beans.property.SimpleIntegerProperty;
import javafx.beans.property.SimpleLongProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.collections.FXCollections;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.Label;
import javafx.scene.control.TableCell;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

import java.util.HashMap;
import java.util.Map;

public class ReadingView {

    private final VBox root;

    // Entry Form
    private final ComboBox<MonitoringStation> stationCombo;
    private final TextField pm25Field;
    private final TextField pm10Field;
    private final TextField no2Field;
    private final TextField so2Field;
    private final TextField coField;
    private final TextField o3Field;
    private final TextField tempField;
    private final TextField humidityField;
    private final Button previewButton;
    private final Button submitButton;
    private final Button clearButton;
    private final Label previewBadge;
    private final Label feedbackLabel;

    // Filter Bar & Table
    private final ComboBox<MonitoringStation> filterStationCombo;
    private final ComboBox<PollutantType> filterPollutantCombo;
    private final DatePicker fromDatePicker;
    private final DatePicker toDatePicker;
    private final Button applyFilterButton;
    private final Button resetFilterButton;
    private final Button deleteReadingButton;
    private final TableView<PollutionReading> readingTable;

    private Map<Long, String> stationLookup = new HashMap<>();

    public ReadingView() {
        root = new VBox(14);

        // Top Card: Record New Reading
        VBox entryCard = new VBox(10);
        entryCard.getStyleClass().add("card");

        HBox entryHeader = new HBox(12);
        entryHeader.setAlignment(Pos.CENTER_LEFT);
        Label entryTitle = new Label("Record Pollution & Meteorological Reading");
        entryTitle.getStyleClass().add("section-title");
        previewBadge = new Label("AQI Preview: —");
        previewBadge.getStyleClass().add("badge");
        previewBadge.setStyle("-fx-background-color: #F1F5F9; -fx-text-fill: #334155;");
        entryHeader.getChildren().addAll(entryTitle, previewBadge);

        GridPane grid = new GridPane();
        grid.setHgap(10);
        grid.setVgap(8);

        stationCombo = new ComboBox<>();
        stationCombo.setPrefWidth(220);

        pm25Field = createNumField("e.g., 65.0");
        pm10Field = createNumField("e.g., 120.0");
        no2Field = createNumField("e.g., 52.0");
        so2Field = createNumField("e.g., 18.0");
        coField = createNumField("e.g., 1.8");
        o3Field = createNumField("e.g., 60.0");
        tempField = createNumField("e.g., 29.5");
        humidityField = createNumField("e.g., 58.0");

        grid.add(new Label("Station:"), 0, 0);
        grid.add(stationCombo, 1, 0);
        grid.add(new Label("PM2.5 (ug/m3):"), 2, 0);
        grid.add(pm25Field, 3, 0);
        grid.add(new Label("PM10 (ug/m3):"), 4, 0);
        grid.add(pm10Field, 5, 0);
        grid.add(new Label("NO2 (ug/m3):"), 6, 0);
        grid.add(no2Field, 7, 0);

        grid.add(new Label("SO2 (ug/m3):"), 0, 1);
        grid.add(so2Field, 1, 1);
        grid.add(new Label("CO (mg/m3):"), 2, 1);
        grid.add(coField, 3, 1);
        grid.add(new Label("O3 (ug/m3):"), 4, 1);
        grid.add(o3Field, 5, 1);
        grid.add(new Label("Temp (C) / Hum (%):"), 6, 1);
        HBox metBox = new HBox(6, tempField, humidityField);
        tempField.setPrefWidth(72);
        humidityField.setPrefWidth(72);
        grid.add(metBox, 7, 1);

        previewButton = new Button("Preview AQI");
        previewButton.getStyleClass().add("btn-secondary");
        submitButton = new Button("Save Reading");
        submitButton.getStyleClass().add("btn-primary");
        clearButton = new Button("Clear");
        clearButton.getStyleClass().add("btn-secondary");

        feedbackLabel = new Label();
        feedbackLabel.setWrapText(true);

        HBox actionBar = new HBox(10, submitButton, previewButton, clearButton, feedbackLabel);
        actionBar.setAlignment(Pos.CENTER_LEFT);

        entryCard.getChildren().addAll(entryHeader, grid, actionBar);

        // Bottom Card: Historical Readings with Filters
        VBox historyCard = new VBox(10);
        historyCard.getStyleClass().add("card");
        VBox.setVgrow(historyCard, Priority.ALWAYS);

        Label historyTitle = new Label("Historical Pollution Readings");
        historyTitle.getStyleClass().add("section-title");

        filterStationCombo = new ComboBox<>();
        filterStationCombo.setPromptText("All Stations");
        filterStationCombo.setPrefWidth(190);

        filterPollutantCombo = new ComboBox<>(FXCollections.observableArrayList(PollutantType.values()));
        filterPollutantCombo.setPromptText("All Dominant");
        filterPollutantCombo.setPrefWidth(150);

        fromDatePicker = new DatePicker();
        fromDatePicker.setPromptText("From Date");
        fromDatePicker.setPrefWidth(135);

        toDatePicker = new DatePicker();
        toDatePicker.setPromptText("To Date");
        toDatePicker.setPrefWidth(135);

        applyFilterButton = new Button("Filter");
        applyFilterButton.getStyleClass().add("btn-primary");
        resetFilterButton = new Button("Reset");
        resetFilterButton.getStyleClass().add("btn-secondary");
        deleteReadingButton = new Button("Delete Selected");
        deleteReadingButton.getStyleClass().add("btn-danger");

        HBox filterBar = new HBox(8,
                filterStationCombo, filterPollutantCombo, fromDatePicker, toDatePicker,
                applyFilterButton, resetFilterButton, deleteReadingButton);
        filterBar.setAlignment(Pos.CENTER_LEFT);

        readingTable = new TableView<>();
        readingTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);
        VBox.setVgrow(readingTable, Priority.ALWAYS);

        TableColumn<PollutionReading, Number> colId = new TableColumn<>("ID");
        colId.setCellValueFactory(d -> new SimpleLongProperty(d.getValue().getId()));
        colId.setMaxWidth(50);

        TableColumn<PollutionReading, String> colTime = new TableColumn<>("Timestamp");
        colTime.setCellValueFactory(d -> new SimpleStringProperty(DateTimeUtil.formatShort(d.getValue().getRecordedAt())));

        TableColumn<PollutionReading, String> colStation = new TableColumn<>("Station");
        colStation.setCellValueFactory(d -> new SimpleStringProperty(
                stationLookup.getOrDefault(d.getValue().getStationId(), "Station #" + d.getValue().getStationId())));

        TableColumn<PollutionReading, Number> colPm25 = new TableColumn<>("PM2.5");
        colPm25.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getPm25()));

        TableColumn<PollutionReading, Number> colPm10 = new TableColumn<>("PM10");
        colPm10.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getPm10()));

        TableColumn<PollutionReading, Number> colNo2 = new TableColumn<>("NO2");
        colNo2.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getNo2()));

        TableColumn<PollutionReading, Number> colSo2 = new TableColumn<>("SO2");
        colSo2.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getSo2()));

        TableColumn<PollutionReading, Number> colCo = new TableColumn<>("CO");
        colCo.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getCo()));

        TableColumn<PollutionReading, Number> colO3 = new TableColumn<>("O3");
        colO3.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getO3()));

        TableColumn<PollutionReading, String> colMet = new TableColumn<>("Temp / Hum");
        colMet.setCellValueFactory(d -> new SimpleStringProperty(
                String.format("%.1fC / %.0f%%", d.getValue().getTemperature(), d.getValue().getHumidity())));

        TableColumn<PollutionReading, Number> colAqi = new TableColumn<>("AQI");
        colAqi.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getAqiValue()));

        TableColumn<PollutionReading, String> colCat = new TableColumn<>("Category");
        colCat.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getAqiCategory().getLabel()));
        colCat.setCellFactory(col -> new TableCell<>() {
            @Override
            protected void updateItem(String item, boolean empty) {
                super.updateItem(item, empty);
                if (empty || item == null) {
                    setText(null);
                    setStyle("");
                } else {
                    PollutionReading r = getTableView().getItems().get(getIndex());
                    setText(item);
                    setStyle("-fx-font-weight: bold; -fx-text-fill: " + r.getAqiCategory().getHexColor() + ";");
                }
            }
        });

        TableColumn<PollutionReading, String> colDom = new TableColumn<>("Dominant");
        colDom.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getDominantPollutant().getDisplayName()));

        TableColumn<PollutionReading, String> colSrc = new TableColumn<>("Source");
        colSrc.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().isSimulated() ? "Sim" : "Manual"));

        readingTable.getColumns().addAll(
                colId, colTime, colStation, colPm25, colPm10, colNo2, colSo2, colCo, colO3,
                colMet, colAqi, colCat, colDom, colSrc);

        historyCard.getChildren().addAll(historyTitle, filterBar, readingTable);
        root.getChildren().addAll(entryCard, historyCard);
    }

    private TextField createNumField(String prompt) {
        TextField tf = new TextField();
        tf.setPromptText(prompt);
        tf.setPrefWidth(105);
        return tf;
    }

    public void setStationLookup(Map<Long, String> lookup) {
        this.stationLookup = lookup;
        readingTable.refresh();
    }

    public VBox getRoot() { return root; }
    public ComboBox<MonitoringStation> getStationCombo() { return stationCombo; }
    public TextField getPm25Field() { return pm25Field; }
    public TextField getPm10Field() { return pm10Field; }
    public TextField getNo2Field() { return no2Field; }
    public TextField getSo2Field() { return so2Field; }
    public TextField getCoField() { return coField; }
    public TextField getO3Field() { return o3Field; }
    public TextField getTempField() { return tempField; }
    public TextField getHumidityField() { return humidityField; }
    public Button getPreviewButton() { return previewButton; }
    public Button getSubmitButton() { return submitButton; }
    public Button getClearButton() { return clearButton; }
    public Label getPreviewBadge() { return previewBadge; }
    public Label getFeedbackLabel() { return feedbackLabel; }
    public ComboBox<MonitoringStation> getFilterStationCombo() { return filterStationCombo; }
    public ComboBox<PollutantType> getFilterPollutantCombo() { return filterPollutantCombo; }
    public DatePicker getFromDatePicker() { return fromDatePicker; }
    public DatePicker getToDatePicker() { return toDatePicker; }
    public Button getApplyFilterButton() { return applyFilterButton; }
    public Button getResetFilterButton() { return resetFilterButton; }
    public Button getDeleteReadingButton() { return deleteReadingButton; }
    public TableView<PollutionReading> getReadingTable() { return readingTable; }
}
