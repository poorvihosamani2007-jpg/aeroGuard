package com.aeroguard.model;

import com.aeroguard.model.enums.UserRole;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

public class OperatorUser extends User {

    private static final Set<String> ALLOWED_VIEWS;

    static {
        Set<String> views = new LinkedHashSet<>();
        views.add("DASHBOARD");
        views.add("STATIONS");
        views.add("SENSORS");
        views.add("READINGS");
        views.add("ALERTS");
        views.add("ANALYTICS");
        views.add("HOTSPOTS");
        views.add("SIMULATION");
        views.add("REPORTS");
        ALLOWED_VIEWS = Collections.unmodifiableSet(views);
    }

    public OperatorUser(long id, String username, String passwordHash, String fullName,
                        boolean active, LocalDateTime createdAt) {
        super(id, username, passwordHash, fullName, UserRole.OPERATOR, active, createdAt);
    }

    @Override
    public Set<String> getAllowedViews() {
        return ALLOWED_VIEWS;
    }

    @Override
    public boolean canManageStations() {
        return false;
    }

    @Override
    public boolean canManageSensors() {
        return false;
    }

    @Override
    public boolean canRecordReadings() {
        return true;
    }

    @Override
    public boolean canResolveAlerts() {
        return true;
    }

    @Override
    public boolean canRunSimulation() {
        return true;
    }

    @Override
    public boolean canExportReports() {
        return true;
    }

    @Override
    public boolean canManageSettings() {
        return false;
    }

    @Override
    public String getRoleSummary() {
        return "Monitoring operator with permissions to log readings, run simulations, export reports, and resolve alerts.";
    }
}
