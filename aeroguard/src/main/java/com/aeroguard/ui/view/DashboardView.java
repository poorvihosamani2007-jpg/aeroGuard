package com.aeroguard.ui.view;

import javafx.beans.property.SimpleIntegerProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.chart.BarChart;
import javafx.scene.chart.CategoryAxis;
import javafx.scene.chart.LineChart;
import javafx.scene.chart.NumberAxis;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TableCell;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

/**
 * Environmental monitoring overview dashboard displaying KPIs, charts,
 * latest station air quality snapshot, active alerts, and health advisory.
 */
public class DashboardView {

    public static class StationSnapshotRow {
        private final String stationName;
        private final String zone;
        private final String status;
        private final int latestAqi;
        private final String category;
        private final String categoryHex;
        private final String dominant;
        private final String tempHumidity;
        private final String updatedAt;

        public StationSnapshotRow(String stationName, String zone, String status, int latestAqi,
                                  String category, String categoryHex, String dominant,
                                  String tempHumidity, String updatedAt) {
            this.stationName = stationName;
            this.zone = zone;
            this.status = status;
            this.latestAqi = latestAqi;
            this.category = category;
            this.categoryHex = categoryHex;
            this.dominant = dominant;
            this.tempHumidity = tempHumidity;
            this.updatedAt = updatedAt;
        }

        public String getStationName() { return stationName; }
        public String getZone() { return zone; }
        public String getStatus() { return status; }
        public int getLatestAqi() { return latestAqi; }
        public String getCategory() { return category; }
        public String getCategoryHex() { return categoryHex; }
        public String getDominant() { return dominant; }
        public String getTempHumidity() { return tempHumidity; }
        public String getUpdatedAt() { return updatedAt; }
    }

    private final ScrollPane root;
    private final Label campusBannerLabel;
    private final Button refreshButton;

    // KPI values
    private final Label avgAqiValue;
    private final Label avgAqiSub;
    private final Label worstStationValue;
    private final Label worstStationSub;
    private final Label activeAlertsValue;
    private final Label activeAlertsSub;
    private final Label infraValue;
    private final Label infraSub;

    // Charts
    private final BarChart<String, Number> stationAqiBarChart;
    private final LineChart<String, Number> aqiTrendLineChart;

    // Table & Advisory
    private final TableView<StationSnapshotRow> stationTable;
    private final Label advisoryHeadline;
    private final Label advisoryGeneral;
    private final Label advisorySensitive;
    private final Label advisoryAction;
    private final Label advisoryTip;

    public DashboardView() {
        VBox container = new VBox(16);
        container.setPadding(new Insets(4, 6, 16, 4));

        // Top bar
        HBox bannerRow = new HBox(12);
        bannerRow.setAlignment(Pos.CENTER_LEFT);
        campusBannerLabel = new Label("Campus Air Quality Overview");
        campusBannerLabel.getStyleClass().add("section-title");
        HBox.setHgrow(campusBannerLabel, Priority.ALWAYS);
        refreshButton = new Button("Refresh Dashboard");
        refreshButton.getStyleClass().add("btn-secondary");
        bannerRow.getChildren().addAll(campusBannerLabel, refreshButton);

        // KPI Row
        avgAqiValue = new Label("-");
        avgAqiSub = new Label("No readings yet");
        VBox kpi1 = buildKpiCard("Campus Average AQI", avgAqiValue, avgAqiSub);

        worstStationValue = new Label("-");
        worstStationSub = new Label("No readings yet");
        VBox kpi2 = buildKpiCard("Highest Pollution Station", worstStationValue, worstStationSub);

        activeAlertsValue = new Label("0");
        activeAlertsSub = new Label("Open / Acknowledged alerts");
        VBox kpi3 = buildKpiCard("Active Pollution Alerts", activeAlertsValue, activeAlertsSub);

        infraValue = new Label("0 / 0");
        infraSub = new Label("Active stations / Online sensors");
        VBox kpi4 = buildKpiCard("Monitoring Network", infraValue, infraSub);

        HBox kpiRow = new HBox(14, kpi1, kpi2, kpi3, kpi4);
        for (Node n : kpiRow.getChildren()) {
            HBox.setHgrow(n, Priority.ALWAYS);
        }

        // Charts Row
        CategoryAxis barX = new CategoryAxis();
        NumberAxis barY = new NumberAxis(0, 500, 100);
        barY.setLabel("Latest AQI");
        stationAqiBarChart = new BarChart<>(barX, barY);
        stationAqiBarChart.setTitle("Latest AQI by Station");
        stationAqiBarChart.setLegendVisible(false);
        stationAqiBarChart.setAnimated(false);
        stationAqiBarChart.setPrefHeight(270);

        CategoryAxis lineX = new CategoryAxis();
        NumberAxis lineY = new NumberAxis();
        lineY.setLabel("Avg AQI");
        aqiTrendLineChart = new LineChart<>(lineX, lineY);
        aqiTrendLineChart.setTitle("Recent Campus Daily AQI Trend");
        aqiTrendLineChart.setLegendVisible(false);
        aqiTrendLineChart.setAnimated(false);
        aqiTrendLineChart.setPrefHeight(270);

        VBox chartBox1 = new VBox(stationAqiBarChart);
        chartBox1.getStyleClass().add("card");
        VBox chartBox2 = new VBox(aqiTrendLineChart);
        chartBox2.getStyleClass().add("card");
        HBox.setHgrow(chartBox1, Priority.ALWAYS);
        HBox.setHgrow(chartBox2, Priority.ALWAYS);
        HBox chartsRow = new HBox(14, chartBox1, chartBox2);

        // Station Snapshot Table
        VBox tableCard = new VBox(10);
        tableCard.getStyleClass().add("card");
        Label tableTitle = new Label("Live Station Air Quality Snapshot");
        tableTitle.getStyleClass().add("section-title");

        stationTable = new TableView<>();
        stationTable.setPrefHeight(215);
        stationTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);

        TableColumn<StationSnapshotRow, String> colName = new TableColumn<>("Station");
        colName.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStationName()));

        TableColumn<StationSnapshotRow, String> colZone = new TableColumn<>("Zone");
        colZone.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getZone()));

        TableColumn<StationSnapshotRow, String> colStatus = new TableColumn<>("Status");
        colStatus.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStatus()));

        TableColumn<StationSnapshotRow, Number> colAqi = new TableColumn<>("Latest AQI");
        colAqi.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getLatestAqi()));

        TableColumn<StationSnapshotRow, String> colCat = new TableColumn<>("Category");
        colCat.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getCategory()));
        colCat.setCellFactory(col -> new TableCell<>() {
            @Override
            protected void updateItem(String item, boolean empty) {
                super.updateItem(item, empty);
                if (empty || item == null) {
                    setText(null);
                    setStyle("");
                } else {
                    StationSnapshotRow row = getTableView().getItems().get(getIndex());
                    setText(item);
                    setStyle("-fx-font-weight: bold; -fx-text-fill: " + row.getCategoryHex() + ";");
                }
            }
        });

        TableColumn<StationSnapshotRow, String> colDom = new TableColumn<>("Dominant");
        colDom.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getDominant()));

        TableColumn<StationSnapshotRow, String> colMet = new TableColumn<>("Temp / Humidity");
        colMet.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getTempHumidity()));

        TableColumn<StationSnapshotRow, String> colTime = new TableColumn<>("Last Updated");
        colTime.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getUpdatedAt()));

        stationTable.getColumns().addAll(colName, colZone, colStatus, colAqi, colCat, colDom, colMet, colTime);
        tableCard.getChildren().addAll(tableTitle, stationTable);

        // Health & Environmental Advisory Panel
        VBox advisoryCard = new VBox(8);
        advisoryCard.getStyleClass().add("card");
        Label advTitle = new Label("Current Precautionary Health & Environmental Advisory");
        advTitle.getStyleClass().add("section-title");

        advisoryHeadline = new Label("-");
        advisoryHeadline.setStyle("-fx-font-size: 14px; -fx-font-weight: bold; -fx-text-fill: #0F172A;");
        advisoryGeneral = new Label("-");
        advisorySensitive = new Label("-");
        advisoryAction = new Label("-");
        advisoryTip = new Label("-");
        for (Label l : new Label[]{advisoryHeadline, advisoryGeneral, advisorySensitive, advisoryAction, advisoryTip}) {
            l.setWrapText(true);
        }

        VBox advInner = new VBox(6, advisoryHeadline, advisoryGeneral, advisorySensitive, advisoryAction, advisoryTip);
        advInner.getStyleClass().add("advisory-box");
        advisoryCard.getChildren().addAll(advTitle, advInner);

        container.getChildren().addAll(bannerRow, kpiRow, chartsRow, tableCard, advisoryCard);

        root = new ScrollPane(container);
        root.setFitToWidth(true);
        root.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
    }

    private VBox buildKpiCard(String title, Label valueLabel, Label subLabel) {
        Label titleLbl = new Label(title);
        titleLbl.getStyleClass().add("kpi-label");
        valueLabel.getStyleClass().add("kpi-value");
        subLabel.getStyleClass().add("kpi-sub");
        subLabel.setWrapText(true);
        VBox box = new VBox(4, titleLbl, valueLabel, subLabel);
        box.getStyleClass().add("kpi-card");
        box.setMinWidth(200);
        return box;
    }

    public ScrollPane getRoot() { return root; }
    public Button getRefreshButton() { return refreshButton; }
    public Label getCampusBannerLabel() { return campusBannerLabel; }
    public Label getAvgAqiValue() { return avgAqiValue; }
    public Label getAvgAqiSub() { return avgAqiSub; }
    public Label getWorstStationValue() { return worstStationValue; }
    public Label getWorstStationSub() { return worstStationSub; }
    public Label getActiveAlertsValue() { return activeAlertsValue; }
    public Label getActiveAlertsSub() { return activeAlertsSub; }
    public Label getInfraValue() { return infraValue; }
    public Label getInfraSub() { return infraSub; }
    public BarChart<String, Number> getStationAqiBarChart() { return stationAqiBarChart; }
    public LineChart<String, Number> getAqiTrendLineChart() { return aqiTrendLineChart; }
    public TableView<StationSnapshotRow> getStationTable() { return stationTable; }
    public Label getAdvisoryHeadline() { return advisoryHeadline; }
    public Label getAdvisoryGeneral() { return advisoryGeneral; }
    public Label getAdvisorySensitive() { return advisorySensitive; }
    public Label getAdvisoryAction() { return advisoryAction; }
    public Label getAdvisoryTip() { return advisoryTip; }
}
