package com.aeroguard.model;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.UserRole;

import java.time.LocalDateTime;
import java.util.Set;

/**
 * Abstract base class for system users demonstrating inheritance and runtime polymorphism
 * across role-specific subclasses (AdminUser, OperatorUser, PublicUser).
 */
public abstract class User extends BaseEntity {

    private String username;
    private String passwordHash;
    private String fullName;
    private UserRole role;
    private boolean active;

    protected User() {
        super();
        this.active = true;
    }

    protected User(long id, String username, String passwordHash, String fullName,
                   UserRole role, boolean active, LocalDateTime createdAt) {
        super(id, createdAt);
        this.username = username;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.role = role;
        this.active = active;
    }

    public abstract Set<String> getAllowedViews();

    public abstract boolean canManageStations();

    public abstract boolean canManageSensors();

    public abstract boolean canRecordReadings();

    public abstract boolean canResolveAlerts();

    public abstract boolean canRunSimulation();

    public abstract boolean canExportReports();

    public abstract boolean canManageSettings();

    public abstract String getRoleSummary();

    @Override
    public void validate() throws InvalidReadingException {
        if (username == null || username.isBlank()) {
            throw new InvalidReadingException("Username cannot be empty.");
        }
        if (fullName == null || fullName.isBlank()) {
            throw new InvalidReadingException("Full name cannot be empty.");
        }
        if (role == null) {
            throw new InvalidReadingException("User role is required.");
        }
    }

    public static User createByRole(long id, String username, String passwordHash, String fullName,
                                    UserRole role, boolean active, LocalDateTime createdAt) {
        if (role == null) {
            throw new IllegalArgumentException("User role cannot be null.");
        }
        switch (role) {
            case ADMIN:
                return new AdminUser(id, username, passwordHash, fullName, active, createdAt);
            case OPERATOR:
                return new OperatorUser(id, username, passwordHash, fullName, active, createdAt);
            case PUBLIC:
            default:
                return new PublicUser(id, username, passwordHash, fullName, active, createdAt);
        }
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public UserRole getRole() {
        return role;
    }

    public void setRole(UserRole role) {
        this.role = role;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    @Override
    public String toString() {
        return fullName + " (" + role.getDisplayName() + ")";
    }
}
