package com.aeroguard.model;

import com.aeroguard.model.enums.UserRole;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

public class AdminUser extends User {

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
        views.add("SETTINGS");
        ALLOWED_VIEWS = Collections.unmodifiableSet(views);
    }

    public AdminUser(long id, String username, String passwordHash, String fullName,
                     boolean active, LocalDateTime createdAt) {
        super(id, username, passwordHash, fullName, UserRole.ADMIN, active, createdAt);
    }

    @Override
    public Set<String> getAllowedViews() {
        return ALLOWED_VIEWS;
    }

    @Override
    public boolean canManageStations() {
        return true;
    }

    @Override
    public boolean canManageSensors() {
        return true;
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
        return true;
    }

    @Override
    public String getRoleSummary() {
        return "Full administrative control over stations, sensors, readings, alerts, and system settings.";
    }
}
