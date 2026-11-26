package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.HealthRecommendation;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.AlertStatus;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.view.AlertView;
import javafx.collections.FXCollections;
import javafx.scene.Node;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class AlertController implements ScreenController {

    private final AlertView view;
    private final ServiceContainer services;
    private final User currentUser;

    public AlertController(AlertView view, ServiceContainer services, User currentUser) {
        this.view = view;
        this.services = services;
        this.currentUser = currentUser;
        applyPermissions();
        wireEvents();
    }

    private void applyPermissions() {
        boolean canResolve = currentUser.canResolveAlerts();
        view.getAcknowledgeButton().setDisable(!canResolve);
        view.getResolveButton().setDisable(!canResolve);
    }

    private void wireEvents() {
        view.getStatusFilterCombo().setOnAction(e -> loadAlerts());
        view.getRefreshButton().setOnAction(e -> refresh());
        view.getAcknowledgeButton().setOnAction(e -> handleAcknowledge());
        view.getResolveButton().setOnAction(e -> handleResolve());

        view.getAlertTable().getSelectionModel().selectedItemProperty().addListener((obs, oldVal, newVal) -> {
            if (newVal != null) {
                showRecommendationsForAlert(newVal);
            }
        });
    }

    @Override
    public Node getViewNode() {
        return view.getRoot();
    }

    @Override
    public void refresh() {
        try {
            Map<Long, String> lookup = new HashMap<>();
            for (MonitoringStation st : services.getStationService().getAllStations()) {
                lookup.put(st.getId(), st.getName());
            }
            view.setStationLookup(lookup);
            loadAlerts();
        } catch (AeroGuardException e) {
            AlertDialogUtil.showError("Load Error", e.getMessage());
        }
    }

    private void loadAlerts() {
        try {
            String filter = view.getStatusFilterCombo().getValue();
            List<PollutionAlert> alerts;
            if (filter == null || "ALL".equals(filter)) {
                alerts = services.getAlertService().getAllAlerts();
            } else {
                alerts = services.getAlertService().getAlertsByStatus(AlertStatus.valueOf(filter));
            }
            view.getAlertTable().setItems(FXCollections.observableArrayList(alerts));
            if (!alerts.isEmpty()) {
                showRecommendationsForAlert(alerts.get(0));
            }
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleAcknowledge() {
        PollutionAlert selected = view.getAlertTable().getSelectionModel().getSelectedItem();
        if (selected == null) {
            setFeedback("Select an alert from the table first.", true);
            return;
        }
        try {
            services.getAlertService().acknowledgeAlert(selected.getId(), currentUser);
            loadAlerts();
            setFeedback("Alert #" + selected.getId() + " marked as ACKNOWLEDGED.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void handleResolve() {
        PollutionAlert selected = view.getAlertTable().getSelectionModel().getSelectedItem();
        if (selected == null) {
            setFeedback("Select an alert from the table first.", true);
            return;
        }
        Optional<String> notesOpt = AlertDialogUtil.promptText(
                "Resolve Pollution Alert",
                "Enter mitigation action or resolution notes for Alert #" + selected.getId(),
                "Verified pollutant levels and issued campus advisory.");
        if (notesOpt.isEmpty()) {
            return;
        }
        try {
            services.getAlertService().resolveAlert(selected.getId(), currentUser, notesOpt.get());
            loadAlerts();
            setFeedback("Alert #" + selected.getId() + " marked as RESOLVED.", false);
        } catch (AeroGuardException e) {
            setFeedback(e.getMessage(), true);
        }
    }

    private void showRecommendationsForAlert(PollutionAlert alert) {
        PollutantType guessed = inferPollutantFromMessage(alert.getMessage());
        HealthRecommendation rec = services.getRecommendationProvider()
                .getRecommendation(alert.getAqiValue(), guessed);
        view.getRecHeadline().setText("[AQI " + alert.getAqiValue() + " — " + rec.getCategory().getLabel() + "] " + rec.getHeadline());
        view.getRecHeadline().setStyle("-fx-font-weight: bold; -fx-text-fill: " + rec.getCategory().getHexColor() + ";");
        view.getRecPublic().setText("General Public: " + rec.getGeneralPublicAdvice());
        view.getRecSensitive().setText("Sensitive Groups: " + rec.getSensitiveGroupsAdvice());
        view.getRecAction().setText("Recommended Action: " + rec.getEnvironmentalAction() + " " + rec.getPollutantSpecificTip());
    }

    private PollutantType inferPollutantFromMessage(String msg) {
        if (msg == null) {
            return PollutantType.PM2_5;
        }
        for (PollutantType p : PollutantType.values()) {
            if (msg.contains(p.getDisplayName())) {
                return p;
            }
        }
        return PollutantType.PM2_5;
    }

    private void setFeedback(String msg, boolean error) {
        view.getFeedbackLabel().setText(msg);
        view.getFeedbackLabel().getStyleClass().removeAll("error-label", "success-label");
        view.getFeedbackLabel().getStyleClass().add(error ? "error-label" : "success-label");
    }
}
