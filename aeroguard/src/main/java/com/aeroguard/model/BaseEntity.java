package com.aeroguard.model;

import com.aeroguard.exception.InvalidReadingException;

import java.time.LocalDateTime;

/**
 * Abstract base entity providing identity and creation timestamp shared by all domain entities.
 */
public abstract class BaseEntity {

    protected long id;
    protected LocalDateTime createdAt;

    protected BaseEntity() {
        this.createdAt = LocalDateTime.now();
    }

    protected BaseEntity(long id, LocalDateTime createdAt) {
        this.id = id;
        this.createdAt = createdAt != null ? createdAt : LocalDateTime.now();
    }

    public long getId() {
        return id;
    }

    public void setId(long id) {
        this.id = id;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    /**
     * Enforces domain invariants prior to persistence.
     */
    public abstract void validate() throws InvalidReadingException;
}
