package com.aeroguard.model;

import com.aeroguard.model.enums.UserRole;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

public class PublicUser extends User {

    private static final Set<String> ALLOWED_VIEWS;

    static {
        Set<String> views = new LinkedHashSet<>();
        views.add("DASHBOARD");
        views.add("ALERTS");
        views.add("ANALYTICS");
        views.add("HOTSPOTS");
        ALLOWED_VIEWS = Collections.unmodifiableSet(views);
    }

    public PublicUser(long id, String username, String passwordHash, String fullName,
                      boolean active, LocalDateTime createdAt) {
        super(id, username, passwordHash, fullName, UserRole.PUBLIC, active, createdAt);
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
        return false;
    }

    @Override
    public boolean canResolveAlerts() {
        return false;
    }

    @Override
    public boolean canRunSimulation() {
        return false;
    }

    @Override
    public boolean canExportReports() {
        return false;
    }

    @Override
    public boolean canManageSettings() {
        return false;
    }

    @Override
    public String getRoleSummary() {
        return "Read-only public dashboard access for viewing AQI levels, hotspots, warnings, and health advisories.";
    }
}
