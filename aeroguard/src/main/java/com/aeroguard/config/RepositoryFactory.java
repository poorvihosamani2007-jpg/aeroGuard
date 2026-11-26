package com.aeroguard.config;

import com.aeroguard.dao.AlertDAO;
import com.aeroguard.dao.ReadingDAO;
import com.aeroguard.dao.SensorDAO;
import com.aeroguard.dao.SettingsDAO;
import com.aeroguard.dao.StationDAO;
import com.aeroguard.dao.UserDAO;
import com.aeroguard.dao.demo.DemoAlertDAO;
import com.aeroguard.dao.demo.DemoDataSeeder;
import com.aeroguard.dao.demo.DemoReadingDAO;
import com.aeroguard.dao.demo.DemoSensorDAO;
import com.aeroguard.dao.demo.DemoSettingsDAO;
import com.aeroguard.dao.demo.DemoStationDAO;
import com.aeroguard.dao.demo.DemoUserDAO;
import com.aeroguard.dao.demo.FileStorageManager;
import com.aeroguard.dao.jdbc.JdbcAlertDAO;
import com.aeroguard.dao.jdbc.JdbcReadingDAO;
import com.aeroguard.dao.jdbc.JdbcSensorDAO;
import com.aeroguard.dao.jdbc.JdbcSettingsDAO;
import com.aeroguard.dao.jdbc.JdbcStationDAO;
import com.aeroguard.dao.jdbc.JdbcUserDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.service.AQICalculator;

import java.nio.file.Path;

/**
 * Cleanly separates JDBC MySQL DAOs from persistent local-file Demo Mode DAOs.
 */
public class RepositoryFactory {

    private final AppConfig.StorageMode activeMode;
    private final UserDAO userDAO;
    private final StationDAO stationDAO;
    private final SensorDAO sensorDAO;
    private final ReadingDAO readingDAO;
    private final AlertDAO alertDAO;
    private final SettingsDAO settingsDAO;
    private final DemoDataSeeder demoDataSeeder;

    public RepositoryFactory(AppConfig config, AQICalculator aqiCalculator) throws DatabaseConnectionException {
        AppConfig.StorageMode desired = config.getStorageMode();
        if (desired == AppConfig.StorageMode.MYSQL && DatabaseManager.getInstance().testConnection()) {
            this.activeMode = AppConfig.StorageMode.MYSQL;
            this.userDAO = new JdbcUserDAO();
            this.stationDAO = new JdbcStationDAO();
            this.sensorDAO = new JdbcSensorDAO();
            this.readingDAO = new JdbcReadingDAO();
            this.alertDAO = new JdbcAlertDAO();
            this.settingsDAO = new JdbcSettingsDAO();
            this.demoDataSeeder = null;
        } else {
            this.activeMode = AppConfig.StorageMode.DEMO;
            FileStorageManager storage = new FileStorageManager(config.getDemoDataDirectory());
            this.userDAO = new DemoUserDAO(storage);
            this.stationDAO = new DemoStationDAO(storage);
            this.sensorDAO = new DemoSensorDAO(storage);
            this.readingDAO = new DemoReadingDAO(storage);
            this.alertDAO = new DemoAlertDAO(storage);
            this.settingsDAO = new DemoSettingsDAO(storage);
            this.demoDataSeeder = new DemoDataSeeder(
                    storage, userDAO, stationDAO, sensorDAO, readingDAO, alertDAO, settingsDAO, aqiCalculator);
            this.demoDataSeeder.seedIfEmpty();
        }
    }

    /**
     * Dedicated constructor for isolated unit/integration testing with a temporary directory.
     */
    public RepositoryFactory(Path demoDir, AQICalculator aqiCalculator, boolean seedData)
            throws DatabaseConnectionException {
        this.activeMode = AppConfig.StorageMode.DEMO;
        FileStorageManager storage = new FileStorageManager(demoDir);
        this.userDAO = new DemoUserDAO(storage);
        this.stationDAO = new DemoStationDAO(storage);
        this.sensorDAO = new DemoSensorDAO(storage);
        this.readingDAO = new DemoReadingDAO(storage);
        this.alertDAO = new DemoAlertDAO(storage);
        this.settingsDAO = new DemoSettingsDAO(storage);
        this.demoDataSeeder = new DemoDataSeeder(
                storage, userDAO, stationDAO, sensorDAO, readingDAO, alertDAO, settingsDAO, aqiCalculator);
        if (seedData) {
            this.demoDataSeeder.seedIfEmpty();
        }
    }

    public AppConfig.StorageMode getActiveMode() {
        return activeMode;
    }

    public boolean isDemoMode() {
        return activeMode == AppConfig.StorageMode.DEMO;
    }

    public UserDAO getUserDAO() {
        return userDAO;
    }

    public StationDAO getStationDAO() {
        return stationDAO;
    }

    public SensorDAO getSensorDAO() {
        return sensorDAO;
    }

    public ReadingDAO getReadingDAO() {
        return readingDAO;
    }

    public AlertDAO getAlertDAO() {
        return alertDAO;
    }

    public SettingsDAO getSettingsDAO() {
        return settingsDAO;
    }

    public DemoDataSeeder getDemoDataSeeder() {
        return demoDataSeeder;
    }
}
