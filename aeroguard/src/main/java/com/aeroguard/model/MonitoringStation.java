package com.aeroguard.model;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.StationStatus;

import java.time.LocalDateTime;

/**
 * Represents a physical air quality monitoring station on a campus or urban zone.
 */
public class MonitoringStation extends BaseEntity {

    private String stationCode;
    private String name;
    private String zone;
    private double latitude;
    private double longitude;
    private StationStatus status;

    public MonitoringStation() {
        super();
        this.status = StationStatus.ACTIVE;
    }

    public MonitoringStation(String stationCode, String name, String zone,
                             double latitude, double longitude, StationStatus status) {
        this(0L, stationCode, name, zone, latitude, longitude, status, LocalDateTime.now());
    }

    public MonitoringStation(long id, String stationCode, String name, String zone,
                             double latitude, double longitude, StationStatus status,
                             LocalDateTime createdAt) {
        super(id, createdAt);
        this.stationCode = stationCode;
        this.name = name;
        this.zone = zone;
        this.latitude = latitude;
        this.longitude = longitude;
        this.status = status != null ? status : StationStatus.ACTIVE;
    }

    @Override
    public void validate() throws InvalidReadingException {
        if (stationCode == null || stationCode.isBlank()) {
            throw new InvalidReadingException("Station code is required.");
        }
        if (name == null || name.isBlank()) {
            throw new InvalidReadingException("Station name is required.");
        }
        if (zone == null || zone.isBlank()) {
            throw new InvalidReadingException("Station zone is required.");
        }
        if (latitude < -90.0 || latitude > 90.0) {
            throw new InvalidReadingException("Latitude must be between -90 and 90 degrees.");
        }
        if (longitude < -180.0 || longitude > 180.0) {
            throw new InvalidReadingException("Longitude must be between -180 and 180 degrees.");
        }
        if (status == null) {
            throw new InvalidReadingException("Station status is required.");
        }
    }

    public String getStationCode() {
        return stationCode;
    }

    public void setStationCode(String stationCode) {
        this.stationCode = stationCode;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getZone() {
        return zone;
    }

    public void setZone(String zone) {
        this.zone = zone;
    }

    public double getLatitude() {
        return latitude;
    }

    public void setLatitude(double latitude) {
        this.latitude = latitude;
    }

    public double getLongitude() {
        return longitude;
    }

    public void setLongitude(double longitude) {
        this.longitude = longitude;
    }

    public StationStatus getStatus() {
        return status;
    }

    public void setStatus(StationStatus status) {
        this.status = status;
    }

    @Override
    public String toString() {
        return name + " (" + stationCode + ")";
    }
}
