package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.SensorView;
import com.aeroguard.util.ValidationUtil;
import javafx.collections.FXCollections;
import javafx.scene.Node;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class SensorController implements ScreenController {

    private final SensorView view;
    private final ServiceContainer services;
    private final User currentUser;
    private Sensor selectedSensor;

    public SensorController(SensorView view, ServiceContainer services, User currentUser) {
        this.view = view;
        this.services = services;
        this.currentUser = currentUser;
        applyPermissions();
        wireEvents();
    }

    private void applyPermissions() {
        boolean canManage = currentUser.canManageSensors();
        view.getAddButton().setDisable(!canManage);
        view.getUpdateButton().setDisable(!canManage);
        view.getDeleteButton().setDisable(!canManage);
        view.getCalibrateButton().setDisable(!currentUser.canRecordReadings());
        if (!canManage) {
            setFeedback("Operator mode: you may view sensors and trigger sensor calibration.", false);
        }
    }

    private void wireEvents() {
        view.getPollutantCombo().setOnAction(e -> {
            PollutantType p = view.getPollutantCombo().getValue();
            if (p != null) {
                view.getTypeCombo().setValue(p.getSensorType());
            }
        });

        view.getFilterStationCombo().setOnAction(e -> loadSensors());
        view.getResetFilterButton().setOnAction(e -> {
            view.getFilterStationCombo().setValue(null);
            loadSensors();
        });

        view.getSensorTable().getSelectionModel().selectedItemProperty().addListener((obs, oldVal, newVal) -> {
            selectedSensor = newVal;
            if (newVal != null) {
                populateForm(newVal);
            }
        });

        view.getAddButton().setOnAction(e -> handleAdd());
        view.getUpdateButton().setOnAction(e -> handleUpdate());
        view.getCalibrateButton().setOnAction(e -> handleCalibrate());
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
            view.getStationCombo().setItems(FXCollections.observableArrayList(stations));
            view.getFilterStationCombo().setItems(FXCollections.observableArrayList(stations));
            if (view.getStationCombo().getValue() == null && !stations.isEmpty()) {
                view.getStationCombo().setValue(stations.get(0));
            }
            Map<Long, String> lookup = new HashMap<>();
            for (MonitoringStation st : stations) {
                lookup.put(st.getId(), st.getName());
            }
            view.setStationNameLookup(lookup);
            loadSensors();
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Load Error", e.getMessage());
        }
    }

    private void loadSensors() {
        try {
            MonitoringStation filter = view.getFilterStationCombo().getValue();
            List<Sensor> sensors = (filter == null)
                    ? services.getSensorService().getAllSensors()
                    : services.getSensorService().getSensorsByStation(filter.getId());
            view.getSensorTable().setItems(FXCollections.observableArrayList(sensors));
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleAdd() {
        try {
            Sensor sensor = buildFromForm(0L, LocalDateTime.now(), LocalDateTime.now());
            Sensor saved = services.getSensorService().addSensor(sensor);
            clearForm();
            loadSensors();
            setFeedback("Added sensor " + saved.getSensorCode() + " successfully.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleUpdate() {
        if (selectedSensor == null) {
            setFeedback("Select a sensor from the table first.", true);
            return;
        }
        try {
            Sensor updated = buildFromForm(selectedSensor.getId(),
                    selectedSensor.getLastCalibratedAt(), selectedSensor.getCreatedAt());
            services.getSensorService().updateSensor(updated);
            clearForm();
            loadSensors();
            setFeedback("Updated sensor " + updated.getSensorCode() + ".", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleCalibrate() {
        if (selectedSensor == null) {
            setFeedback("Select a sensor to calibrate.", true);
            return;
        }
        try {
            services.getSensorService().calibrateSensor(selectedSensor.getId());
            loadSensors();
            setFeedback("Calibrated sensor " + selectedSensor.getSensorCode() + " and set status to ONLINE.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleDelete() {
        if (selectedSensor == null) {
            setFeedback("Select a sensor to delete.", true);
            return;
        }
        if (!AlertDialogUtil.confirm("Delete Sensor", "Delete sensor " + selectedSensor.getSensorCode() + "?")) {
            return;
        }
        try {
            services.getSensorService().deleteSensor(selectedSensor.getId());
            clearForm();
            loadSensors();
            setFeedback("Sensor deleted.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private Sensor buildFromForm(long id, LocalDateTime calAt, LocalDateTime createdAt) throws AeroGuardException {
        MonitoringStation st = view.getStationCombo().getValue();
        if (st == null) {
            throw new InvalidReadingException("Please select an assigned monitoring station.");
        }
        String code = ValidationUtil.requireNonBlank(view.getCodeField().getText(), "Sensor Code");
        String model = ValidationUtil.requireNonBlank(view.getModelField().getText(), "Model Name");
        PollutantType pollutant = view.getPollutantCombo().getValue();
        SensorType type = view.getTypeCombo().getValue();
        SensorStatus status = view.getStatusCombo().getValue();
        return Sensor.createByType(id, st.getId(), code, model, type, pollutant,
                pollutant.getUnit(), status, calAt, createdAt);
    }

    private void populateForm(Sensor s) {
        view.getCodeField().setText(s.getSensorCode());
        view.getModelField().setText(s.getModelName());
        view.getPollutantCombo().setValue(s.getMeasuredPollutant());
        view.getTypeCombo().setValue(s.getSensorType());
        view.getStatusCombo().setValue(s.getStatus());
        for (MonitoringStation st : view.getStationCombo().getItems()) {
            if (st.getId() == s.getStationId()) {
                view.getStationCombo().setValue(st);
                break;
            }
        }
    }

    private void clearForm() {
        selectedSensor = null;
        view.getSensorTable().getSelectionModel().clearSelection();
        view.getCodeField().clear();
        view.getModelField().clear();
        view.getPollutantCombo().setValue(PollutantType.PM2_5);
        view.getTypeCombo().setValue(SensorType.PARTICULATE);
        view.getStatusCombo().setValue(SensorStatus.ONLINE);
    }

    private void setFeedback(String msg, boolean error) {
        view.getFeedbackLabel().setText(msg);
        view.getFeedbackLabel().getStyleClass().removeAll("error-label", "success-label");
        view.getFeedbackLabel().getStyleClass().add(error ? "error-label" : "success-label");
    }
}
