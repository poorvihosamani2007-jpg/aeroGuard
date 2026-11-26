package com.aeroguard.ui.view;

import com.aeroguard.model.MonitoringStation;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.Label;
import javafx.scene.control.TextArea;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

public class ReportView {

    private final VBox root;
    private final ComboBox<MonitoringStation> stationCombo;
    private final DatePicker fromDatePicker;
    private final DatePicker toDatePicker;
    private final Button previewButton;
    private final Button exportCsvButton;
    private final Button exportSummaryButton;
    private final Button resetFilterButton;
    private final Label feedbackLabel;
    private final TextArea previewArea;

    public ReportView() {
        root = new VBox(14);

        VBox controlsCard = new VBox(12);
        controlsCard.getStyleClass().add("card");

        Label title = new Label("Historical Reporting & CSV / Text Export");
        title.getStyleClass().add("section-title");

        stationCombo = new ComboBox<>();
        stationCombo.setPromptText("All Monitoring Stations");
        stationCombo.setPrefWidth(220);

        fromDatePicker = new DatePicker();
        fromDatePicker.setPromptText("From Date");
        toDatePicker = new DatePicker();
        toDatePicker.setPromptText("To Date");

        previewButton = new Button("Generate Preview");
        previewButton.getStyleClass().add("btn-secondary");
        resetFilterButton = new Button("All Dates");
        resetFilterButton.getStyleClass().add("btn-secondary");

        HBox filterRow = new HBox(10,
                new Label("Station:"), stationCombo,
                new Label("From:"), fromDatePicker,
                new Label("To:"), toDatePicker,
                previewButton, resetFilterButton);
        filterRow.setAlignment(Pos.CENTER_LEFT);

        exportCsvButton = new Button("Export Filtered Readings to CSV (.csv)");
        exportCsvButton.getStyleClass().add("btn-primary");
        exportSummaryButton = new Button("Export Executive Summary Report (.txt)");
        exportSummaryButton.getStyleClass().add("btn-warning");

        feedbackLabel = new Label();
        feedbackLabel.setWrapText(true);

        HBox exportRow = new HBox(10, exportCsvButton, exportSummaryButton, feedbackLabel);
        exportRow.setAlignment(Pos.CENTER_LEFT);

        controlsCard.getChildren().addAll(title, filterRow, exportRow);

        VBox previewCard = new VBox(8);
        previewCard.getStyleClass().add("card");
        VBox.setVgrow(previewCard, Priority.ALWAYS);

        Label previewTitle = new Label("Report Preview");
        previewTitle.getStyleClass().add("section-title");

        previewArea = new TextArea();
        previewArea.setEditable(false);
        previewArea.setStyle("-fx-font-family: 'Consolas', 'Monospaced'; -fx-font-size: 12px;");
        VBox.setVgrow(previewArea, Priority.ALWAYS);

        previewCard.getChildren().addAll(previewTitle, previewArea);
        root.getChildren().addAll(controlsCard, previewCard);
    }

    public VBox getRoot() { return root; }
    public ComboBox<MonitoringStation> getStationCombo() { return stationCombo; }
    public DatePicker getFromDatePicker() { return fromDatePicker; }
    public DatePicker getToDatePicker() { return toDatePicker; }
    public Button getPreviewButton() { return previewButton; }
    public Button getExportCsvButton() { return exportCsvButton; }
    public Button getExportSummaryButton() { return exportSummaryButton; }
    public Button getResetFilterButton() { return resetFilterButton; }
    public Label getFeedbackLabel() { return feedbackLabel; }
    public TextArea getPreviewArea() { return previewArea; }
}
