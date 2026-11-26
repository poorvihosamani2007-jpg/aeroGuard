package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.StationView;
import com.aeroguard.util.ValidationUtil;
import javafx.collections.FXCollections;
import javafx.scene.Node;

import java.util.List;

public class StationController implements ScreenController {

    private final StationView view;
    private final ServiceContainer services;
    private final User currentUser;
    private MonitoringStation selectedStation;

    public StationController(StationView view, ServiceContainer services, User currentUser) {
        this.view = view;
        this.services = services;
        this.currentUser = currentUser;
        applyPermissions();
        wireEvents();
    }

    private void applyPermissions() {
        boolean canManage = currentUser.canManageStations();
        view.getAddButton().setDisable(!canManage);
        view.getUpdateButton().setDisable(!canManage);
        view.getDeleteButton().setDisable(!canManage);
        if (!canManage) {
            setFeedback("Read-only view: only Administrators can add, modify, or delete stations.", false);
        }
    }

    private void wireEvents() {
        view.getSearchButton().setOnAction(e -> handleSearch());
        view.getSearchField().setOnAction(e -> handleSearch());
        view.getResetSearchButton().setOnAction(e -> {
            view.getSearchField().clear();
            refresh();
        });

        view.getStationTable().getSelectionModel().selectedItemProperty().addListener((obs, oldVal, newVal) -> {
            selectedStation = newVal;
            if (newVal != null) {
                populateForm(newVal);
            }
        });

        view.getAddButton().setOnAction(e -> handleAdd());
        view.getUpdateButton().setOnAction(e -> handleUpdate());
        view.getDeleteButton().setOnAction(e -> handleDelete());
        view.getClearButton().setOnAction(e -> clearForm());
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        try {
            List<MonitoringStation> stations = services.getStationService().getAllStations();
            view.getStationTable().setItems(FXCollections.observableArrayList(stations));
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Load Error", e.getMessage());
        }
    }

    private void handleSearch() {
        try {
            List<MonitoringStation> stations = services.getStationService()
                    .searchStations(view.getSearchField().getText());
            view.getStationTable().setItems(FXCollections.observableArrayList(stations));
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleAdd() {
        try {
            MonitoringStation station = buildFromForm(0L);
            MonitoringStation saved = services.getStationService().addStation(station);
            clearForm();
            refresh();
            setFeedback("Added station " + saved.getStationCode() + " successfully.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleUpdate() {
        if (selectedStation == null) {
            setFeedback("Select a station from the table first.", true);
            return;
        }
        try {
            MonitoringStation updated = buildFromForm(selectedStation.getId());
            updated.setCreatedAt(selectedStation.getCreatedAt());
            services.getStationService().updateStation(updated);
            clearForm();
            refresh();
            setFeedback("Updated station " + updated.getStationCode() + " successfully.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleDelete() {
        if (selectedStation == null) {
            setFeedback("Select a station from the table first.", true);
            return;
        }
        boolean ok = AlertDialogUtil.confirm("Delete Monitoring Station",
                "Delete station '" + selectedStation.getName() + "' (" + selectedStation.getStationCode() + ")?");
        if (!ok) {
            return;
        }
        try {
            services.getStationService().deleteStation(selectedStation.getId());
            clearForm();
            refresh();
            setFeedback("Station deleted successfully.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private MonitoringStation buildFromForm(long id) throws AeroGuardException {
        String code = ValidationUtil.requireNonBlank(view.getCodeField().getText(), "Station Code");
        String name = ValidationUtil.requireNonBlank(view.getNameField().getText(), "Station Name");
        String zone = ValidationUtil.requireNonBlank(view.getZoneField().getText(), "Zone");
        double lat = ValidationUtil.parseRequiredDouble(view.getLatitudeField().getText(), "Latitude");
        double lng = ValidationUtil.parseRequiredDouble(view.getLongitudeField().getText(), "Longitude");
        StationStatus status = view.getStatusCombo().getValue();
        return new MonitoringStation(id, code, name, zone, lat, lng, status, null);
    }

    private void populateForm(MonitoringStation st) {
        view.getCodeField().setText(st.getStationCode());
        view.getNameField().setText(st.getName());
        view.getZoneField().setText(st.getZone());
        view.getLatitudeField().setText(String.valueOf(st.getLatitude()));
        view.getLongitudeField().setText(String.valueOf(st.getLongitude()));
        view.getStatusCombo().setValue(st.getStatus());
    }

    private void clearForm() {
        selectedStation = null;
        view.getStationTable().getSelectionModel().clearSelection();
        view.getCodeField().clear();
        view.getNameField().clear();
        view.getZoneField().clear();
        view.getLatitudeField().clear();
        view.getLongitudeField().clear();
        view.getStatusCombo().setValue(StationStatus.ACTIVE);
    }

    private void setFeedback(String message, boolean error) {
        view.getFeedbackLabel().setText(message);
        view.getFeedbackLabel().getStyleClass().removeAll("error-label", "success-label");
        view.getFeedbackLabel().getStyleClass().add(error ? "error-label" : "success-label");
    }
}
