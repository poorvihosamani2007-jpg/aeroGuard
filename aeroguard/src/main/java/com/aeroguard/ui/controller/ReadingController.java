package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.AQIResult;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.ReadingService;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.ReadingView;
import com.aeroguard.util.ValidationUtil;
import javafx.collections.FXCollections;
import javafx.scene.Node;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class ReadingController implements ScreenController {

    private final ReadingView view;
    private final ServiceContainer services;
    private final User currentUser;

    public ReadingController(ReadingView view, ServiceContainer services, User currentUser) {
        this.view = view;
        this.services = services;
        this.currentUser = currentUser;
        applyPermissions();
        wireEvents();
    }

    private void applyPermissions() {
        boolean canRecord = currentUser.canRecordReadings();
        view.getSubmitButton().setDisable(!canRecord);
        view.getDeleteReadingButton().setDisable(!currentUser.canManageStations());
    }

    private void wireEvents() {
        view.getPreviewButton().setOnAction(e -> handlePreview());
        view.getSubmitButton().setOnAction(e -> handleSubmit());
        view.getClearButton().setOnAction(e -> clearForm());
        view.getApplyFilterButton().setOnAction(e -> loadReadings());
        view.getResetFilterButton().setOnAction(e -> {
            view.getFilterStationCombo().setValue(null);
            view.getFilterPollutantCombo().setValue(null);
            view.getFromDatePicker().setValue(null);
            view.getToDatePicker().setValue(null);
            loadReadings();
        });
        view.getDeleteReadingButton().setOnAction(e -> handleDelete());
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
            view.setStationLookup(lookup);
            loadReadings();
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Load Error", e.getMessage());
        }
    }

    private void loadReadings() {
        try {
            MonitoringStation st = view.getFilterStationCombo().getValue();
            Long stationId = st != null ? st.getId() : null;
            PollutantType dominant = view.getFilterPollutantCombo().getValue();
            LocalDate from = view.getFromDatePicker().getValue();
            LocalDate to = view.getToDatePicker().getValue();

            List<PollutionReading> readings = services.getReadingService()
                    .getReadings(stationId, dominant, from, to);
            view.getReadingTable().setItems(FXCollections.observableArrayList(readings));
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handlePreview() {
        try {
            PollutionReading draft = buildDraftFromForm();
            AQIResult result = services.getReadingService().previewAQI(draft);
            view.getPreviewBadge().setText("AQI Preview: " + result.getOverallAqi() + " ("
                    + result.getCategory().getLabel() + " | Dominant: "
                    + result.getDominantPollutant().getDisplayName() + ")");
            view.getPreviewBadge().setStyle("-fx-background-color: " + result.getCategory().getHexColor()
                    + "; -fx-text-fill: white; -fx-font-weight: bold;");
            setFeedback("Input validated successfully.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleSubmit() {
        try {
            PollutionReading draft = buildDraftFromForm();
            ReadingService.RecordedOutcome outcome = services.getReadingService().recordReading(draft);
            PollutionReading saved = outcome.getReading();

            view.getPreviewBadge().setText("Recorded AQI: " + saved.getAqiValue()
                    + " (" + saved.getAqiCategory().getLabel() + ")");
            view.getPreviewBadge().setStyle("-fx-background-color: " + saved.getAqiCategory().getHexColor()
                    + "; -fx-text-fill: white; -fx-font-weight: bold;");

            if (outcome.getTriggeredAlert().isPresent()) {
                setFeedback("Reading #" + saved.getId() + " saved (AQI " + saved.getAqiValue()
                        + "). AUTOMATIC POLLUTION ALERT TRIGGERED!", true);
            } else {
                setFeedback("Reading #" + saved.getId() + " saved (AQI " + saved.getAqiValue()
                        + " — " + saved.getAqiCategory().getLabel() + ").", false);
            }

            clearNumericFields();
            loadReadings();
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleDelete() {
        PollutionReading selected = view.getReadingTable().getSelectionModel().getSelectedItem();
        if (selected == null) {
            setFeedback("Select a reading row to delete.", true);
            return;
        }
        if (!AlertDialogUtil.confirm("Delete Reading", "Delete pollution reading #" + selected.getId() + "?")) {
            return;
        }
        try {
            services.getReadingService().deleteReading(selected.getId());
            loadReadings();
            setFeedback("Reading #" + selected.getId() + " deleted.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private PollutionReading buildDraftFromForm() throws AeroGuardException {
        MonitoringStation st = view.getStationCombo().getValue();
        if (st == null) {
            throw new InvalidReadingException("Please select a monitoring station.");
        }
        double pm25 = ValidationUtil.parseRequiredDouble(view.getPm25Field().getText(), "PM2.5");
        double pm10 = ValidationUtil.parseRequiredDouble(view.getPm10Field().getText(), "PM10");
        double no2 = ValidationUtil.parseRequiredDouble(view.getNo2Field().getText(), "NO2");
        double so2 = ValidationUtil.parseRequiredDouble(view.getSo2Field().getText(), "SO2");
        double co = ValidationUtil.parseRequiredDouble(view.getCoField().getText(), "CO");
        double o3 = ValidationUtil.parseRequiredDouble(view.getO3Field().getText(), "O3");
        double temp = ValidationUtil.parseRequiredDouble(view.getTempField().getText(), "Temperature");
        double humidity = ValidationUtil.parseRequiredDouble(view.getHumidityField().getText(), "Humidity");

        return new PollutionReading(
                st.getId(), null, pm25, pm10, no2, so2, co, o3, temp, humidity,
                false, currentUser.getId() > 0 ? currentUser.getId() : null
        );
    }

    private void clearForm() {
        clearNumericFields();
        view.getPreviewBadge().setText("AQI Preview: —");
        view.getPreviewBadge().setStyle("-fx-background-color: #F1F5F9; -fx-text-fill: #334155;");
        view.getFeedbackLabel().setText("");
    }

    private void clearNumericFields() {
        view.getPm25Field().clear();
        view.getPm10Field().clear();
        view.getNo2Field().clear();
        view.getSo2Field().clear();
        view.getCoField().clear();
        view.getO3Field().clear();
        view.getTempField().clear();
        view.getHumidityField().clear();
    }

    private void setFeedback(String msg, boolean error) {
        view.getFeedbackLabel().setText(msg);
        view.getFeedbackLabel().getStyleClass().removeAll("error-label", "success-label");
        view.getFeedbackLabel().getStyleClass().add(error ? "error-label" : "success-label");
    }
}
