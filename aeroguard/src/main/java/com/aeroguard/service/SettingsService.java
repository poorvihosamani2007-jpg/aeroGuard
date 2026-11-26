package com.aeroguard.service;

import com.aeroguard.dao.SettingsDAO;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.AppSetting;

import java.time.LocalDateTime;
import java.util.List;

public class SettingsService {

    public static final String KEY_CAMPUS_NAME = "campus.name";
    public static final String KEY_ALERT_THRESHOLD = "alert.aqi.threshold";
    public static final String KEY_HOTSPOT_THRESHOLD = "hotspot.aqi.threshold";
    public static final String KEY_SIM_INTERVAL = "simulation.interval.sec";

    private final SettingsDAO settingsDAO;

    public SettingsService(SettingsDAO settingsDAO) {
        this.settingsDAO = settingsDAO;
    }

    public String getCampusName() {
        return getString(KEY_CAMPUS_NAME, "Greenfield Engineering Campus");
    }

    public int getAlertAqiThreshold() {
        return getInt(KEY_ALERT_THRESHOLD, 150);
    }

    public int getHotspotAqiThreshold() {
        return getInt(KEY_HOTSPOT_THRESHOLD, 150);
    }

    public int getDefaultSimulationIntervalSec() {
        return getInt(KEY_SIM_INTERVAL, 5);
    }

    public List<AppSetting> getAllSettings() throws AeroGuardException {
        return settingsDAO.findAll();
    }

    public void saveSettings(String campusName, int alertThreshold, int hotspotThreshold, int simIntervalSec)
            throws AeroGuardException {
        if (campusName == null || campusName.isBlank()) {
            throw new InvalidReadingException("Campus / Community name cannot be empty.");
        }
        if (alertThreshold < 50 || alertThreshold > 450) {
            throw new InvalidReadingException("Alert AQI threshold must be between 50 and 450.");
        }
        if (hotspotThreshold < 50 || hotspotThreshold > 450) {
            throw new InvalidReadingException("Hotspot AQI threshold must be between 50 and 450.");
        }
        if (simIntervalSec < 2 || simIntervalSec > 120) {
            throw new InvalidReadingException("Simulation interval must be between 2 and 120 seconds.");
        }
        LocalDateTime now = LocalDateTime.now();
        settingsDAO.upsert(new AppSetting(KEY_CAMPUS_NAME, campusName.trim(),
                "Campus or urban community name shown in dashboard & reports", now));
        settingsDAO.upsert(new AppSetting(KEY_ALERT_THRESHOLD, String.valueOf(alertThreshold),
                "Minimum AQI value that automatically generates a pollution alert", now));
        settingsDAO.upsert(new AppSetting(KEY_HOTSPOT_THRESHOLD, String.valueOf(hotspotThreshold),
                "AQI exceedance threshold used in hotspot detection", now));
        settingsDAO.upsert(new AppSetting(KEY_SIM_INTERVAL, String.valueOf(simIntervalSec),
                "Default interval in seconds for background sensor simulation", now));
    }

    private String getString(String key, String fallback) {
        try {
            return settingsDAO.findByKey(key).map(AppSetting::getValue).orElse(fallback);
        } catch (Exception e) {
            return fallback;
        }
    }

    private int getInt(String key, int fallback) {
        try {
            return Integer.parseInt(getString(key, String.valueOf(fallback)).trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
