package com.aeroguard.ui.view;

import com.aeroguard.model.HotspotSummary;
import javafx.beans.property.SimpleDoubleProperty;
import javafx.beans.property.SimpleIntegerProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.collections.FXCollections;
import javafx.geometry.Pos;
import javafx.scene.chart.BarChart;
import javafx.scene.chart.CategoryAxis;
import javafx.scene.chart.NumberAxis;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.TableCell;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

public class HotspotView {

    private final VBox root;
    private final ComboBox<String> windowCombo;
    private final Button refreshButton;
    private final Label topHotspotBanner;
    private final BarChart<String, Number> hotspotBarChart;
    private final TableView<HotspotSummary> hotspotTable;

    public HotspotView() {
        root = new VBox(14);

        // Controls + Top Hotspot Banner
        VBox headerCard = new VBox(10);
        headerCard.getStyleClass().add("card");

        windowCombo = new ComboBox<>(FXCollections.observableArrayList(
                "Last 24 Hours", "Last 7 Days", "Last 30 Days", "All Time"));
        windowCombo.setValue("Last 7 Days");

        refreshButton = new Button("Recalculate Hotspots");
        refreshButton.getStyleClass().add("btn-primary");

        HBox bar = new HBox(10, new Label("Analysis Window:"), windowCombo, refreshButton);
        bar.setAlignment(Pos.CENTER_LEFT);

        topHotspotBanner = new Label("Computing pollution hotspots...");
        topHotspotBanner.setStyle("-fx-font-size: 14px; -fx-font-weight: bold; -fx-text-fill: #B91C1C;");
        topHotspotBanner.setWrapText(true);

        Label formulaNote = new Label(
                "Composite Risk Score = 55% Avg AQI + 30% Peak AQI + 15% Exceedance Rate (%) — ranked using PriorityQueue.");
        formulaNote.getStyleClass().add("muted-label");

        headerCard.getChildren().addAll(bar, topHotspotBanner, formulaNote);

        // Bar Chart
        VBox chartCard = new VBox(8);
        chartCard.getStyleClass().add("card");
        CategoryAxis xAxis = new CategoryAxis();
        NumberAxis yAxis = new NumberAxis();
        yAxis.setLabel("Composite Hotspot Score");
        hotspotBarChart = new BarChart<>(xAxis, yAxis);
        hotspotBarChart.setTitle("Pollution Hotspot Risk Score by Station");
        hotspotBarChart.setLegendVisible(false);
        hotspotBarChart.setAnimated(false);
        hotspotBarChart.setPrefHeight(250);
        chartCard.getChildren().add(hotspotBarChart);

        // Ranked Table
        VBox tableCard = new VBox(8);
        tableCard.getStyleClass().add("card");
        VBox.setVgrow(tableCard, Priority.ALWAYS);

        Label tableTitle = new Label("Ranked Pollution Hotspots");
        tableTitle.getStyleClass().add("section-title");

        hotspotTable = new TableView<>();
        hotspotTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);
        VBox.setVgrow(hotspotTable, Priority.ALWAYS);

        TableColumn<HotspotSummary, String> colCode = new TableColumn<>("Code");
        colCode.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStationCode()));
        TableColumn<HotspotSummary, String> colName = new TableColumn<>("Station");
        colName.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStationName()));
        TableColumn<HotspotSummary, String> colZone = new TableColumn<>("Zone");
        colZone.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getZone()));
        TableColumn<HotspotSummary, Number> colCnt = new TableColumn<>("Readings");
        colCnt.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getReadingCount()));
        TableColumn<HotspotSummary, Number> colAvg = new TableColumn<>("Avg AQI");
        colAvg.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getAverageAqi()));
        TableColumn<HotspotSummary, Number> colPeak = new TableColumn<>("Peak AQI");
        colPeak.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getPeakAqi()));
        TableColumn<HotspotSummary, Number> colExc = new TableColumn<>("Exceedances");
        colExc.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getExceedanceCount()));
        TableColumn<HotspotSummary, String> colDom = new TableColumn<>("Primary Pollutant");
        colDom.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getPrimaryPollutant().getDisplayName()));
        TableColumn<HotspotSummary, Number> colScore = new TableColumn<>("Risk Score");
        colScore.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getHotspotScore()));
        TableColumn<HotspotSummary, String> colRisk = new TableColumn<>("Risk Classification");
        colRisk.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getRiskLevel()));
        colRisk.setCellFactory(col -> new TableCell<>() {
            @Override
            protected void updateItem(String item, boolean empty) {
                super.updateItem(item, empty);
                if (empty || item == null) {
                    setText(null);
                    setStyle("");
                } else {
                    setText(item);
                    if (item.contains("CRITICAL")) {
                        setStyle("-fx-font-weight: bold; -fx-text-fill: #7F1D1D;");
                    } else if (item.contains("HIGH")) {
                        setStyle("-fx-font-weight: bold; -fx-text-fill: #DC2626;");
                    } else if (item.contains("MODERATE")) {
                        setStyle("-fx-font-weight: bold; -fx-text-fill: #D97706;");
                    } else {
                        setStyle("-fx-font-weight: bold; -fx-text-fill: #16A34A;");
                    }
                }
            }
        });

        hotspotTable.getColumns().addAll(colCode, colName, colZone, colCnt, colAvg, colPeak, colExc, colDom, colScore, colRisk);
        tableCard.getChildren().addAll(tableTitle, hotspotTable);

        root.getChildren().addAll(headerCard, chartCard, tableCard);
    }

    public VBox getRoot() { return root; }
    public ComboBox<String> getWindowCombo() { return windowCombo; }
    public Button getRefreshButton() { return refreshButton; }
    public Label getTopHotspotBanner() { return topHotspotBanner; }
    public BarChart<String, Number> getHotspotBarChart() { return hotspotBarChart; }
    public TableView<HotspotSummary> getHotspotTable() { return hotspotTable; }
}
