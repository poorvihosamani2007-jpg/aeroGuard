package com.aeroguard.ui.view;

import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.enums.AlertStatus;
import com.aeroguard.util.DateTimeUtil;
import javafx.beans.property.SimpleIntegerProperty;
import javafx.beans.property.SimpleLongProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.collections.FXCollections;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.TableCell;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

import java.util.HashMap;
import java.util.Map;

public class AlertView {

    private final VBox root;
    private final ComboBox<String> statusFilterCombo;
    private final Button acknowledgeButton;
    private final Button resolveButton;
    private final Button refreshButton;
    private final Label feedbackLabel;
    private final TableView<PollutionAlert> alertTable;

    private final Label recHeadline;
    private final Label recPublic;
    private final Label recSensitive;
    private final Label recAction;

    private Map<Long, String> stationLookup = new HashMap<>();

    public AlertView() {
        root = new VBox(14);

        VBox tableCard = new VBox(10);
        tableCard.getStyleClass().add("card");
        VBox.setVgrow(tableCard, Priority.ALWAYS);

        statusFilterCombo = new ComboBox<>(FXCollections.observableArrayList(
                "ALL", AlertStatus.OPEN.name(), AlertStatus.ACKNOWLEDGED.name(), AlertStatus.RESOLVED.name()));
        statusFilterCombo.setValue("ALL");

        acknowledgeButton = new Button("Acknowledge Alert");
        acknowledgeButton.getStyleClass().add("btn-warning");
        resolveButton = new Button("Resolve Alert");
        resolveButton.getStyleClass().add("btn-primary");
        refreshButton = new Button("Refresh");
        refreshButton.getStyleClass().add("btn-secondary");

        feedbackLabel = new Label();
        feedbackLabel.setWrapText(true);

        HBox toolbar = new HBox(10,
                new Label("Status Filter:"), statusFilterCombo,
                acknowledgeButton, resolveButton, refreshButton, feedbackLabel);
        toolbar.setAlignment(Pos.CENTER_LEFT);

        alertTable = new TableView<>();
        alertTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);
        VBox.setVgrow(alertTable, Priority.ALWAYS);

        TableColumn<PollutionAlert, Number> colId = new TableColumn<>("ID");
        colId.setCellValueFactory(d -> new SimpleLongProperty(d.getValue().getId()));
        colId.setMaxWidth(55);

        TableColumn<PollutionAlert, String> colStation = new TableColumn<>("Station");
        colStation.setCellValueFactory(d -> new SimpleStringProperty(
                stationLookup.getOrDefault(d.getValue().getStationId(), "Station #" + d.getValue().getStationId())));

        TableColumn<PollutionAlert, Number> colAqi = new TableColumn<>("AQI");
        colAqi.setCellValueFactory(d -> new SimpleIntegerProperty(d.getValue().getAqiValue()));
        colAqi.setMaxWidth(65);

        TableColumn<PollutionAlert, String> colSev = new TableColumn<>("Severity");
        colSev.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getSeverity().getLabel()));
        colSev.setCellFactory(col -> new TableCell<>() {
            @Override
            protected void updateItem(String item, boolean empty) {
                super.updateItem(item, empty);
                if (empty || item == null) {
                    setText(null);
                    setStyle("");
                } else {
                    PollutionAlert a = getTableView().getItems().get(getIndex());
                    setText(item);
                    setStyle("-fx-font-weight: bold; -fx-text-fill: " + a.getSeverity().getHexColor() + ";");
                }
            }
        });

        TableColumn<PollutionAlert, String> colStatus = new TableColumn<>("Status");
        colStatus.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStatus().getDisplayName()));

        TableColumn<PollutionAlert, String> colMsg = new TableColumn<>("Alert Message");
        colMsg.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getMessage()));
        colMsg.setPrefWidth(300);

        TableColumn<PollutionAlert, String> colTime = new TableColumn<>("Triggered At");
        colTime.setCellValueFactory(d -> new SimpleStringProperty(DateTimeUtil.formatShort(d.getValue().getTriggeredAt())));

        TableColumn<PollutionAlert, String> colNotes = new TableColumn<>("Resolution Notes");
        colNotes.setCellValueFactory(d -> new SimpleStringProperty(
                d.getValue().getResolutionNotes() != null ? d.getValue().getResolutionNotes() : "-"));

        alertTable.getColumns().addAll(colId, colStation, colAqi, colSev, colStatus, colMsg, colTime, colNotes);
        tableCard.getChildren().addAll(toolbar, alertTable);

        // Advisory Panel linked to Selected Alert
        VBox advisoryCard = new VBox(8);
        advisoryCard.getStyleClass().add("card");
        Label advTitle = new Label("Precautionary Health & Environmental Recommendations for Selected Alert");
        advTitle.getStyleClass().add("section-title");

        recHeadline = new Label("Select an alert above to inspect specific health & campus mitigation guidance.");
        recHeadline.setStyle("-fx-font-weight: bold;");
        recPublic = new Label("");
        recSensitive = new Label("");
        recAction = new Label("");
        for (Label l : new Label[]{recHeadline, recPublic, recSensitive, recAction}) {
            l.setWrapText(true);
        }

        VBox advInner = new VBox(5, recHeadline, recPublic, recSensitive, recAction);
        advInner.getStyleClass().add("advisory-box");
        advisoryCard.getChildren().addAll(advTitle, advInner);

        root.getChildren().addAll(tableCard, advisoryCard);
    }

    public void setStationLookup(Map<Long, String> lookup) {
        this.stationLookup = lookup;
        alertTable.refresh();
    }

    public VBox getRoot() { return root; }
    public ComboBox<String> getStatusFilterCombo() { return statusFilterCombo; }
    public Button getAcknowledgeButton() { return acknowledgeButton; }
    public Button getResolveButton() { return resolveButton; }
    public Button getRefreshButton() { return refreshButton; }
    public Label getFeedbackLabel() { return feedbackLabel; }
    public TableView<PollutionAlert> getAlertTable() { return alertTable; }
    public Label getRecHeadline() { return recHeadline; }
    public Label getRecPublic() { return recPublic; }
    public Label getRecSensitive() { return recSensitive; }
    public Label getRecAction() { return recAction; }
}
