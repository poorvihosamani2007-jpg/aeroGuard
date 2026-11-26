package com.aeroguard.service;

import com.aeroguard.dao.AlertDAO;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.EntityNotFoundException;
import com.aeroguard.exception.UnauthorizedActionException;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.AlertStatus;

import java.time.LocalDateTime;
import java.util.List;

public class AlertService {

    private final AlertDAO alertDAO;

    public AlertService(AlertDAO alertDAO) {
        this.alertDAO = alertDAO;
    }

    public List<PollutionAlert> getAllAlerts() throws AeroGuardException {
        return alertDAO.findAll();
    }

    public List<PollutionAlert> getActiveAlerts() throws AeroGuardException {
        return alertDAO.findActiveAlerts();
    }

    public List<PollutionAlert> getAlertsByStatus(AlertStatus status) throws AeroGuardException {
        if (status == null) {
            return alertDAO.findAll();
        }
        return alertDAO.findByStatus(status);
    }

    public PollutionAlert acknowledgeAlert(long alertId, User actingUser) throws AeroGuardException {
        if (actingUser == null || !actingUser.canResolveAlerts()) {
            throw new UnauthorizedActionException("Your role does not permit acknowledging alerts.");
        }
        PollutionAlert alert = alertDAO.findById(alertId)
                .orElseThrow(() -> new EntityNotFoundException("Alert #" + alertId + " not found."));
        if (alert.getStatus() == AlertStatus.RESOLVED) {
            return alert;
        }
        alert.setStatus(AlertStatus.ACKNOWLEDGED);
        alertDAO.update(alert);
        return alert;
    }

    public PollutionAlert resolveAlert(long alertId, User actingUser, String notes) throws AeroGuardException {
        if (actingUser == null || !actingUser.canResolveAlerts()) {
            throw new UnauthorizedActionException("Your role does not permit resolving alerts.");
        }
        PollutionAlert alert = alertDAO.findById(alertId)
                .orElseThrow(() -> new EntityNotFoundException("Alert #" + alertId + " not found."));
        alert.setStatus(AlertStatus.RESOLVED);
        alert.setResolvedBy(actingUser.getId());
        alert.setResolvedAt(LocalDateTime.now());
        alert.setResolutionNotes((notes == null || notes.isBlank()) ? "Resolved by " + actingUser.getFullName() : notes.trim());
        alertDAO.update(alert);
        return alert;
    }
}
