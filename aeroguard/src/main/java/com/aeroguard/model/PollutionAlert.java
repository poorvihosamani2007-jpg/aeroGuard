package com.aeroguard.model;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.AlertSeverity;
import com.aeroguard.model.enums.AlertStatus;

import java.time.LocalDateTime;

/**
 * Represents an automated pollution alert triggered when AQI exceeds configured thresholds.
 */
public class PollutionAlert extends BaseEntity {

    private long stationId;
    private long readingId;
    private int aqiValue;
    private AlertSeverity severity;
    private AlertStatus status;
    private String message;
    private LocalDateTime triggeredAt;
    private Long resolvedBy;
    private LocalDateTime resolvedAt;
    private String resolutionNotes;

    public PollutionAlert() {
        super();
        this.status = AlertStatus.OPEN;
        this.triggeredAt = LocalDateTime.now();
    }

    public PollutionAlert(long stationId, long readingId, int aqiValue,
                          AlertSeverity severity, String message) {
        this(0L, stationId, readingId, aqiValue, severity, AlertStatus.OPEN,
                message, LocalDateTime.now(), null, null, null);
    }

    public PollutionAlert(long id, long stationId, long readingId, int aqiValue,
                          AlertSeverity severity, AlertStatus status, String message,
                          LocalDateTime triggeredAt, Long resolvedBy,
                          LocalDateTime resolvedAt, String resolutionNotes) {
        super(id, triggeredAt);
        this.stationId = stationId;
        this.readingId = readingId;
        this.aqiValue = aqiValue;
        this.severity = severity;
        this.status = status != null ? status : AlertStatus.OPEN;
        this.message = message;
        this.triggeredAt = triggeredAt != null ? triggeredAt : LocalDateTime.now();
        this.resolvedBy = resolvedBy;
        this.resolvedAt = resolvedAt;
        this.resolutionNotes = resolutionNotes;
    }

    @Override
    public void validate() throws InvalidReadingException {
        if (stationId <= 0) {
            throw new InvalidReadingException("Alert requires a valid station ID.");
        }
        if (message == null || message.isBlank()) {
            throw new InvalidReadingException("Alert message cannot be empty.");
        }
    }

    public long getStationId() {
        return stationId;
    }

    public void setStationId(long stationId) {
        this.stationId = stationId;
    }

    public long getReadingId() {
        return readingId;
    }

    public void setReadingId(long readingId) {
        this.readingId = readingId;
    }

    public int getAqiValue() {
        return aqiValue;
    }

    public void setAqiValue(int aqiValue) {
        this.aqiValue = aqiValue;
    }

    public AlertSeverity getSeverity() {
        return severity;
    }

    public void setSeverity(AlertSeverity severity) {
        this.severity = severity;
    }

    public AlertStatus getStatus() {
        return status;
    }

    public void setStatus(AlertStatus status) {
        this.status = status;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public LocalDateTime getTriggeredAt() {
        return triggeredAt;
    }

    public void setTriggeredAt(LocalDateTime triggeredAt) {
        this.triggeredAt = triggeredAt;
    }

    public Long getResolvedBy() {
        return resolvedBy;
    }

    public void setResolvedBy(Long resolvedBy) {
        this.resolvedBy = resolvedBy;
    }

    public LocalDateTime getResolvedAt() {
        return resolvedAt;
    }

    public void setResolvedAt(LocalDateTime resolvedAt) {
        this.resolvedAt = resolvedAt;
    }

    public String getResolutionNotes() {
        return resolutionNotes;
    }

    public void setResolutionNotes(String resolutionNotes) {
        this.resolutionNotes = resolutionNotes;
    }
}
