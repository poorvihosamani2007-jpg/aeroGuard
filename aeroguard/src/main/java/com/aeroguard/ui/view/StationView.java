package com.aeroguard.ui.view;

import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.util.DateTimeUtil;
import javafx.beans.property.SimpleDoubleProperty;
import javafx.beans.property.SimpleLongProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.collections.FXCollections;
import javafx.geometry.Insets;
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

public class StationView {

    private final HBox root;
    private final TextField searchField;
    private final Button searchButton;
    private final Button resetSearchButton;
    private final TableView<MonitoringStation> stationTable;

    private final TextField codeField;
    private final TextField nameField;
    private final TextField zoneField;
    private final TextField latitudeField;
    private final TextField longitudeField;
    private final ComboBox<StationStatus> statusCombo;
    private final Button addButton;
    private final Button updateButton;
    private final Button deleteButton;
    private final Button clearButton;
    private final Label feedbackLabel;
    private final VBox formCard;

    public StationView() {
        root = new HBox(16);

        // Left: Search + Table
        VBox leftPane = new VBox(12);
        leftPane.getStyleClass().add("card");
        HBox.setHgrow(leftPane, Priority.ALWAYS);

        HBox searchBar = new HBox(8);
        searchBar.setAlignment(Pos.CENTER_LEFT);
        searchField = new TextField();
        searchField.setPromptText("Search by station code, name, or zone...");
        HBox.setHgrow(searchField, Priority.ALWAYS);
        searchButton = new Button("Search");
        searchButton.getStyleClass().add("btn-primary");
        resetSearchButton = new Button("Show All");
        resetSearchButton.getStyleClass().add("btn-secondary");
        searchBar.getChildren().addAll(searchField, searchButton, resetSearchButton);

        stationTable = new TableView<>();
        stationTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY);
        VBox.setVgrow(stationTable, Priority.ALWAYS);

        TableColumn<MonitoringStation, Number> colId = new TableColumn<>("ID");
        colId.setCellValueFactory(d -> new SimpleLongProperty(d.getValue().getId()));
        colId.setMaxWidth(60);

        TableColumn<MonitoringStation, String> colCode = new TableColumn<>("Code");
        colCode.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStationCode()));

        TableColumn<MonitoringStation, String> colName = new TableColumn<>("Station Name");
        colName.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getName()));

        TableColumn<MonitoringStation, String> colZone = new TableColumn<>("Zone");
        colZone.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getZone()));

        TableColumn<MonitoringStation, Number> colLat = new TableColumn<>("Latitude");
        colLat.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getLatitude()));

        TableColumn<MonitoringStation, Number> colLng = new TableColumn<>("Longitude");
        colLng.setCellValueFactory(d -> new SimpleDoubleProperty(d.getValue().getLongitude()));

        TableColumn<MonitoringStation, String> colStatus = new TableColumn<>("Status");
        colStatus.setCellValueFactory(d -> new SimpleStringProperty(d.getValue().getStatus().getDisplayName()));

        TableColumn<MonitoringStation, String> colCreated = new TableColumn<>("Created");
        colCreated.setCellValueFactory(d -> new SimpleStringProperty(DateTimeUtil.formatShort(d.getValue().getCreatedAt())));

        stationTable.getColumns().addAll(colId, colCode, colName, colZone, colLat, colLng, colStatus, colCreated);
        leftPane.getChildren().addAll(searchBar, stationTable);

        // Right: CRUD Form
        formCard = new VBox(12);
        formCard.getStyleClass().add("card");
        formCard.setPrefWidth(340);
        formCard.setMinWidth(320);

        Label formTitle = new Label("Station Details");
        formTitle.getStyleClass().add("section-title");

        GridPane grid = new GridPane();
        grid.setHgap(10);
        grid.setVgap(10);

        codeField = new TextField();
        codeField.setPromptText("e.g., STN-AUD-06");
        nameField = new TextField();
        nameField.setPromptText("e.g., Main Auditorium");
        zoneField = new TextField();
        zoneField.setPromptText("e.g., Cultural Block");
        latitudeField = new TextField();
        latitudeField.setPromptText("e.g., 12.972100");
        longitudeField = new TextField();
        longitudeField.setPromptText("e.g., 77.595100");
        statusCombo = new ComboBox<>(FXCollections.observableArrayList(StationStatus.values()));
        statusCombo.setValue(StationStatus.ACTIVE);
        statusCombo.setMaxWidth(Double.MAX_VALUE);

        grid.add(new Label("Station Code:"), 0, 0);
        grid.add(codeField, 1, 0);
        grid.add(new Label("Name:"), 0, 1);
        grid.add(nameField, 1, 1);
        grid.add(new Label("Zone:"), 0, 2);
        grid.add(zoneField, 1, 2);
        grid.add(new Label("Latitude:"), 0, 3);
        grid.add(latitudeField, 1, 3);
        grid.add(new Label("Longitude:"), 0, 4);
        grid.add(longitudeField, 1, 4);
        grid.add(new Label("Status:"), 0, 5);
        grid.add(statusCombo, 1, 5);

        feedbackLabel = new Label();
        feedbackLabel.setWrapText(true);

        addButton = new Button("Add Station");
        addButton.getStyleClass().add("btn-primary");
        updateButton = new Button("Update Selected");
        updateButton.getStyleClass().add("btn-warning");
        deleteButton = new Button("Delete Selected");
        deleteButton.getStyleClass().add("btn-danger");
        clearButton = new Button("Clear");
        clearButton.getStyleClass().add("btn-secondary");

        HBox row1 = new HBox(8, addButton, updateButton);
        HBox row2 = new HBox(8, deleteButton, clearButton);
        addButton.setMaxWidth(Double.MAX_VALUE);
        updateButton.setMaxWidth(Double.MAX_VALUE);
        deleteButton.setMaxWidth(Double.MAX_VALUE);
        clearButton.setMaxWidth(Double.MAX_VALUE);
        HBox.setHgrow(addButton, Priority.ALWAYS);
        HBox.setHgrow(updateButton, Priority.ALWAYS);
        HBox.setHgrow(deleteButton, Priority.ALWAYS);
        HBox.setHgrow(clearButton, Priority.ALWAYS);

        formCard.getChildren().addAll(formTitle, grid, feedbackLabel, row1, row2);
        root.setPadding(new Insets(2));
        root.getChildren().addAll(leftPane, formCard);
    }

    public HBox getRoot() { return root; }
    public TextField getSearchField() { return searchField; }
    public Button getSearchButton() { return searchButton; }
    public Button getResetSearchButton() { return resetSearchButton; }
    public TableView<MonitoringStation> getStationTable() { return stationTable; }
    public TextField getCodeField() { return codeField; }
    public TextField getNameField() { return nameField; }
    public TextField getZoneField() { return zoneField; }
    public TextField getLatitudeField() { return latitudeField; }
    public TextField getLongitudeField() { return longitudeField; }
    public ComboBox<StationStatus> getStatusCombo() { return statusCombo; }
    public Button getAddButton() { return addButton; }
    public Button getUpdateButton() { return updateButton; }
    public Button getDeleteButton() { return deleteButton; }
    public Button getClearButton() { return clearButton; }
    public Label getFeedbackLabel() { return feedbackLabel; }
    public VBox getFormCard() { return formCard; }
}
