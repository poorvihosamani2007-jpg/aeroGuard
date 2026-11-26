package com.aeroguard.ui.view;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.StationAnalytics;
import javafx.beans.property.SimpleDoubleProperty;
import javafx.beans.property.SimpleIntegerProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.chart.BarChart;
import javafx.scene.chart.CategoryAxis;
import javafx.scene.chart.LineChart;
import javafx.scene.chart.NumberAxis;
import javafx.scene.chart.PieChart;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

public class AnalyticsView {

    private final ScrollPane root;
    private final ComboBox<MonitoringStation> stationCombo;
    private final DatePicker fromDatePicker;
    private final DatePicker toDatePicker;
    private final Button applyButton;
    private final Button resetButton;
    private final Label summaryLabel;

    private final LineChart<String, Number> trendLineChart;
    private final BarChart<String, Number> stationComparisonChart;
    private final PieChart categoryPieChart;
    private final PieChart dominantPollutantPieChart;
    private final TableView<StationAnalytics> comparisonTable;

    public AnalyticsView() {
        VBox container = new VBox(14);
        container.setPadding(new Insets(4, 6, 16, 4));

        // Filter bar
        VBox filterCard = new VBox(8);
        filterCard.getStyleClass().add("card");
        stationCombo = new ComboBox<>();
        stationCombo.setPromptText("All Stations (Trend)");
        stationCombo.setPrefWidth(210);
        fromDatePicker = new DatePicker();
        fromDatePicker.setPromptText("From Date");
        toDatePicker = new DatePicker();
        toDatePicker.setPromptText("To Date");
        applyButton = new Button("Analyze");
        applyButton.getStyleClass().add("btn-primary");
        resetButton = new Button("Last 30 Days");
        resetButton.getStyleClass().add("btn-secondary");
        summaryLabel = new Label();
        summaryLabel.getStyleClass().add("muted-label");

        HBox filterBar = new HBox(10,
                new Label("Station:"), stationCombo,
                new Label("From:"), fromDatePicker,
                new Label("To:"), toDatePicker,
                applyButton, resetButton);
        filterBar.setAlignment(Pos.CENTER_LEFT);
        filterCard.getChildren().addAll(filterBar, summaryLabel);

        // Row 1: Line + Bar charts
        CategoryAxis lx = new CategoryAxis();
        NumberAxis ly = new NumberAxis();
        ly.setLabel("Average AQI");
        trendLineChart = new LineChart<>(lx, ly);
        trendLineChart.setTitle("Historical Daily AQI Trend");
        trendLineChart.setLegendVisible(false);
        trendLineChart.setAnimated(false);
        trendLineChart.setPrefHeight(280);

        CategoryAxis bx = new CategoryAxis();
        NumberAxis by = new NumberAxis();
        by.setLabel("Average AQI");
        stationComparisonChart = new BarChart<>(bx, by);
        stationComparisonChart.setTitle("Station-Wise Average AQI Comparison");
        stationComparisonChart.setLegendVisible(false);
        stationComparisonChart.setAnimated(false);
        stationComparisonChart.setPrefHeight(280);

        VBox c1 = new VBox(trendLineChart);
        c1.getStyleClass().add("card");
        VBox c2 = new VBox(stationComparisonChart);
        c2.getStyleClass().add("card");
        HBox.setHgrow(c1, Priority.ALWAYS);
        HBox.setHgrow(c2, Priority.ALWAYS);
        HBox chartRow1 = new HBox(14, c1, c2);

        // Row 2: Category Pie + Dominant Pollutant Pie
        categoryPieChart = new PieChart();
        categoryPieChart.setTitle("AQI Category Distribution");
        categoryPieChart.setAnimated(false);
        categoryPieChart.setPrefHeight(270);

        dominantPollutantPieChart = new PieChart();
        dominantPollutantPieChart.setTitle("Dominant Pollutant Frequency");
        dominantPollutantPieChart.setAnimated(false);
        dominantPollutantPieChart.setPrefHeight(270);

        VBox c3 = new VBox(categoryPieChart);
        c3.getStyleClass().add("card");
        VBox c4 = new VBox(dominantPollutantPieChart);
        c4.getStyleClass().add("card");
        HBox.setHgrow(c3, Priority.ALWAYS);
        HBox.setHgrow(c4, Priority.ALWAYS);
        HBox chartRow2 = new HBox(14, c3, c4);

        // Station Comparison Table
        VBox tableCard = new VBox(10);
        tableCard.getStyleClass().add("card");
        Label tableTitle = new Label("Station Statistical Summary");
        tableTitle.getStyleClass().add("section-title");

        comparisonTable = new TableView<>();
        comparisonTable.setPrefHeight(210);
        comparisonTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);

        TableColumn<StationAnalytics, String> colSt = new TableColumn<>("Station");
        colSt.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStationName()));
        TableColumn<StationAnalytics, String> colZone = new TableColumn<>("Zone");
        colZone.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getZone()));
        TableColumn<StationAnalytics, Number> colCnt = new TableColumn<>("Readings");
        colCnt.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getTotalReadings()));
        TableColumn<StationAnalytics, Number> colAvg = new TableColumn<>("Avg AQI");
        colAvg.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getAvgAqi()));
        TableColumn<StationAnalytics, Number> colMin = new TableColumn<>("Min AQI");
        colMin.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getMinAqi()));
        TableColumn<StationAnalytics, Number> colMax = new TableColumn<>("Max AQI");
        colMax.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getMaxAqi()));
        TableColumn<StationAnalytics, Number> colPm25 = new TableColumn<>("Avg PM2.5");
        colPm25.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getAvgPm25()));
        TableColumn<StationAnalytics, Number> colPm10 = new TableColumn<>("Avg PM10");
        colPm10.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getAvgPm10()));
        TableColumn<StationAnalytics, String> colMet = new TableColumn<>("Avg Temp / Hum");
        colMet.setCellValueFactory(d -> new SimpleStringProperty(
                String.format("%.1fC / %.0f%%", d.getValue().getAvgTemperature(), d.getValue().getAvgHumidity())));
        TableColumn<StationAnalytics, String> colDom = new TableColumn<>("Primary Pollutant");
        colDom.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getFrequentDominantPollutant().getDisplayName()));

        comparisonTable.getColumns().addAll(colSt, colZone, colCnt, colAvg, colMin, colMax, colPm25, colPm10, colMet, colDom);
        tableCard.getChildren().addAll(tableTitle, comparisonTable);

        container.getChildren().addAll(filterCard, chartRow1, chartRow2, tableCard);

        root = new ScrollPane(container);
        root.setFitToWidth(true);
        root.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
    }

    public ScrollPane getRoot() { return root; }
    public ComboBox<MonitoringStation> getStationCombo() { return stationCombo; }
    public DatePicker getFromDatePicker() { return fromDatePicker; }
    public DatePicker getToDatePicker() { return toDatePicker; }
    public Button getApplyButton() { return applyButton; }
    public Button getResetButton() { return resetButton; }
    public Label getSummaryLabel() { return summaryLabel; }
    public LineChart<String, Number> getTrendLineChart() { return trendLineChart; }
    public BarChart<String, Number> getStationComparisonChart() { return stationComparisonChart; }
    public PieChart getCategoryPieChart() { return categoryPieChart; }
    public PieChart getDominantPollutantPieChart() { return dominantPollutantPieChart; }
    public TableView<StationAnalytics> getComparisonTable() { return comparisonTable; }
}
