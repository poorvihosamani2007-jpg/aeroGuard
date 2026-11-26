package com.aeroguard.model;

import java.time.LocalDateTime;

/**
 * Key-value application setting persisted in database or demo storage.
 */
public class AppSetting {

    private String key;
    private String value;
    private String description;
    private LocalDateTime updatedAt;

    public AppSetting(String key, String value, String description, LocalDateTime updatedAt) {
        this.key = key;
        this.value = value;
        this.description = description;
        this.updatedAt = updatedAt != null ? updatedAt : LocalDateTime.now();
    }

    public String getKey() {
        return key;
    }

    public void setKey(String key) {
        this.key = key;
    }

    public String getValue() {
        return value;
    }

    public void setValue(String value) {
        this.value = value;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
