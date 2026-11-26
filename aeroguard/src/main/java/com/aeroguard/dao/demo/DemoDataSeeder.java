package com.aeroguard.dao.demo;

import com.aeroguard.dao.AlertDAO;
import com.aeroguard.dao.ReadingDAO;
import com.aeroguard.dao.SensorDAO;
import com.aeroguard.dao.SettingsDAO;
import com.aeroguard.dao.StationDAO;
import com.aeroguard.dao.UserDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.AQIResult;
import com.aeroguard.model.AdminUser;
import com.aeroguard.model.AppSetting;
import com.aeroguard.model.GasSensor;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.OperatorUser;
import com.aeroguard.model.ParticulateSensor;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.PublicUser;
import com.aeroguard.model.enums.AlertSeverity;
import com.aeroguard.model.enums.AlertStatus;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.service.AQICalculator;
import com.aeroguard.util.PasswordUtil;

import java.time.LocalDateTime;

/**
 * Populates realistic initial campus monitoring data into local persistent Demo Mode files
 * on first launch (or when an Administrator resets sample data).
 */
public class DemoDataSeeder {

    private final FileStorageManager storage;
    private final UserDAO userDAO;
    private final StationDAO stationDAO;
    private final SensorDAO sensorDAO;
    private final ReadingDAO readingDAO;
    private final AlertDAO alertDAO;
    private final SettingsDAO settingsDAO;
    private final AQICalculator aqiCalculator;

    public DemoDataSeeder(FileStorageManager storage, UserDAO userDAO, StationDAO stationDAO,
                          SensorDAO sensorDAO, ReadingDAO readingDAO, AlertDAO alertDAO,
                          SettingsDAO settingsDAO, AQICalculator aqiCalculator) {
        this.storage = storage;
        this.userDAO = userDAO;
        this.stationDAO = stationDAO;
        this.sensorDAO = sensorDAO;
        this.readingDAO = readingDAO;
        this.alertDAO = alertDAO;
        this.settingsDAO = settingsDAO;
        this.aqiCalculator = aqiCalculator;
    }

    public void seedIfEmpty() throws DatabaseConnectionException {
        if (storage.fileExists("users.tsv") && !userDAO.findAll().isEmpty()) {
            return;
        }
        seedAll();
    }

    public void resetAndSeed() throws DatabaseConnectionException {
        storage.deleteAllDataFiles();
        seedAll();
    }

    private void seedAll() throws DatabaseConnectionException {
        LocalDateTime now = LocalDateTime.now();

        // 1. Default users (salted SHA-256 hashes)
        userDAO.save(new AdminUser(1L, "admin",
                PasswordUtil.hashWithSalt(PasswordUtil.DEFAULT_SEED_SALT, "admin123"),
                "Dr. Ananya Sharma", true, now.minusDays(30)));
        userDAO.save(new OperatorUser(2L, "operator",
                PasswordUtil.hashWithSalt(PasswordUtil.DEFAULT_SEED_SALT, "operator123"),
                "Rohan Verma", true, now.minusDays(25)));
        userDAO.save(new PublicUser(3L, "public",
                PasswordUtil.hashWithSalt(PasswordUtil.DEFAULT_SEED_SALT, "public123"),
                "Campus Visitor", true, now.minusDays(20)));

        // 2. Default application settings
        settingsDAO.upsert(new AppSetting("campus.name", "Greenfield Engineering Campus",
                "Campus or urban community name shown in dashboard & reports", now));
        settingsDAO.upsert(new AppSetting("alert.aqi.threshold", "150",
                "Minimum AQI value that automatically generates a pollution alert", now));
        settingsDAO.upsert(new AppSetting("hotspot.aqi.threshold", "150",
                "AQI exceedance threshold used in hotspot detection", now));
        settingsDAO.upsert(new AppSetting("simulation.interval.sec", "5",
                "Default interval in seconds for background sensor simulation", now));

        // 3. Monitoring stations
        MonitoringStation s1 = stationDAO.save(new MonitoringStation(
                1L, "STN-GATE-01", "Main Campus Gate", "Traffic Corridor",
                12.971599, 77.594563, StationStatus.ACTIVE, now.minusDays(20)));
        MonitoringStation s2 = stationDAO.save(new MonitoringStation(
                2L, "STN-LIB-02", "Central Library Plaza", "Academic Core",
                12.972810, 77.595912, StationStatus.ACTIVE, now.minusDays(20)));
        MonitoringStation s3 = stationDAO.save(new MonitoringStation(
                3L, "STN-LAB-03", "Chemical & Mech Labs", "Laboratory Block",
                12.973940, 77.597220, StationStatus.ACTIVE, now.minusDays(18)));
        MonitoringStation s4 = stationDAO.save(new MonitoringStation(
                4L, "STN-HST-04", "North Student Hostels", "Residential Zone",
                12.975105, 77.593840, StationStatus.ACTIVE, now.minusDays(15)));
        MonitoringStation s5 = stationDAO.save(new MonitoringStation(
                5L, "STN-GRN-05", "Botanical Park & Sports", "Green Belt",
                12.970412, 77.592115, StationStatus.ACTIVE, now.minusDays(14)));

        // 4. Sensors across stations
        sensorDAO.save(new ParticulateSensor(1L, s1.getId(), "SNS-PM25-01", "Nova SDS011 Laser PM",
                PollutantType.PM2_5, "ug/m3", SensorStatus.ONLINE, now.minusDays(10), now.minusDays(20)));
        sensorDAO.save(new GasSensor(2L, s1.getId(), "SNS-NO2-01", "Alphasense NO2-B43F",
                PollutantType.NO2, "ug/m3", SensorStatus.ONLINE, now.minusDays(12), now.minusDays(20)));
        sensorDAO.save(new ParticulateSensor(3L, s2.getId(), "SNS-PM10-02", "Sensirion SPS30 PM",
                PollutantType.PM10, "ug/m3", SensorStatus.ONLINE, now.minusDays(6), now.minusDays(19)));
        sensorDAO.save(new GasSensor(4L, s2.getId(), "SNS-O3-02", "Aeroqual O3-Head",
                PollutantType.O3, "ug/m3", SensorStatus.ONLINE, now.minusDays(14), now.minusDays(19)));
        sensorDAO.save(new GasSensor(5L, s3.getId(), "SNS-SO2-03", "Alphasense SO2-B4",
                PollutantType.SO2, "ug/m3", SensorStatus.ONLINE, now.minusDays(8), now.minusDays(18)));
        sensorDAO.save(new GasSensor(6L, s3.getId(), "SNS-CO-03", "Figaro TGS5042 CO",
                PollutantType.CO, "mg/m3", SensorStatus.ONLINE, now.minusDays(9), now.minusDays(18)));
        sensorDAO.save(new ParticulateSensor(7L, s4.getId(), "SNS-PM25-04", "Plantower PMS5003",
                PollutantType.PM2_5, "ug/m3", SensorStatus.ONLINE, now.minusDays(5), now.minusDays(15)));
        sensorDAO.save(new ParticulateSensor(8L, s5.getId(), "SNS-PM25-05", "Sensirion SPS30 PM",
                PollutantType.PM2_5, "ug/m3", SensorStatus.CALIBRATING, now.minusDays(22), now.minusDays(14)));

        // 5. Realistic multi-day historical readings across all 5 stations
        PollutionReading r1 = createReading(s1.getId(), 1L, 84, 175, 118, 28, 3.1, 64, 31.2, 55, now.minusDays(5));
        PollutionReading r2 = createReading(s1.getId(), 1L, 106, 215, 142, 33, 4.4, 71, 32.0, 51, now.minusDays(4));
        PollutionReading r3 = createReading(s1.getId(), 1L, 132, 268, 165, 38, 5.2, 78, 33.1, 48, now.minusDays(3));
        PollutionReading r4 = createReading(s1.getId(), 1L, 116, 238, 148, 31, 4.3, 72, 32.4, 50, now.minusDays(2));
        PollutionReading r5 = createReading(s1.getId(), 1L, 148, 286, 172, 41, 5.8, 84, 33.6, 46, now.minusDays(1));
        PollutionReading r6 = createReading(s1.getId(), 1L, 128, 254, 156, 36, 4.9, 76, 32.9, 49, now.minusHours(2));

        createReading(s2.getId(), 3L, 36, 70, 41, 14, 1.1, 49, 28.4, 61, now.minusDays(5));
        createReading(s2.getId(), 3L, 42, 82, 46, 16, 1.3, 54, 28.9, 59, now.minusDays(3));
        createReading(s2.getId(), 3L, 51, 94, 53, 18, 1.5, 60, 29.3, 58, now.minusDays(1));
        createReading(s2.getId(), 3L, 45, 86, 48, 15, 1.4, 53, 28.8, 60, now.minusHours(2));

        createReading(s3.getId(), 5L, 74, 146, 94, 210, 3.9, 74, 30.6, 51, now.minusDays(4));
        PollutionReading rLabHigh = createReading(s3.getId(), 5L, 108, 214, 136, 390, 6.4, 88, 31.8, 47, now.minusDays(2));
        PollutionReading rLabRecent = createReading(s3.getId(), 5L, 96, 188, 124, 310, 5.3, 81, 31.1, 49, now.minusHours(3));

        createReading(s4.getId(), 7L, 52, 98, 46, 15, 1.5, 50, 27.5, 66, now.minusDays(4));
        createReading(s4.getId(), 7L, 62, 118, 54, 18, 1.8, 57, 28.1, 64, now.minusDays(2));
        createReading(s4.getId(), 7L, 68, 128, 58, 20, 2.0, 61, 28.3, 62, now.minusHours(4));

        createReading(s5.getId(), 8L, 20, 36, 19, 8, 0.5, 34, 26.1, 71, now.minusDays(4));
        createReading(s5.getId(), 8L, 24, 42, 22, 9, 0.6, 38, 26.5, 69, now.minusDays(2));
        createReading(s5.getId(), 8L, 26, 44, 24, 10, 0.7, 40, 26.8, 68, now.minusHours(1));

        // 6. Seed realistic alerts (resolved, acknowledged, and open)
        alertDAO.save(new PollutionAlert(
                0L, s1.getId(), r3.getId(), r3.getAqiValue(),
                AlertSeverity.fromAqi(r3.getAqiValue()), AlertStatus.RESOLVED,
                "Very Poor air quality detected at Main Campus Gate (AQI " + r3.getAqiValue() + ", dominant: PM2.5).",
                r3.getRecordedAt(), 2L, r3.getRecordedAt().plusHours(3),
                "Campus traffic rerouted and road dust suppression completed."));

        alertDAO.save(new PollutionAlert(
                0L, s3.getId(), rLabHigh.getId(), rLabHigh.getAqiValue(),
                AlertSeverity.fromAqi(rLabHigh.getAqiValue()), AlertStatus.ACKNOWLEDGED,
                "Poor air quality detected at Chemical & Mech Labs (AQI " + rLabHigh.getAqiValue() + ", dominant: "
                        + rLabHigh.getDominantPollutant().getDisplayName() + ").",
                rLabHigh.getRecordedAt(), null, null, null));

        alertDAO.save(new PollutionAlert(
                0L, s1.getId(), r6.getId(), r6.getAqiValue(),
                AlertSeverity.fromAqi(r6.getAqiValue()), AlertStatus.OPEN,
                "Very Poor air quality detected at Main Campus Gate (AQI " + r6.getAqiValue() + ", dominant: "
                        + r6.getDominantPollutant().getDisplayName() + ").",
                r6.getRecordedAt(), null, null, null));

        alertDAO.save(new PollutionAlert(
                0L, s3.getId(), rLabRecent.getId(), rLabRecent.getAqiValue(),
                AlertSeverity.fromAqi(rLabRecent.getAqiValue()), AlertStatus.OPEN,
                "Poor air quality detected at Chemical & Mech Labs (AQI " + rLabRecent.getAqiValue() + ", dominant: "
                        + rLabRecent.getDominantPollutant().getDisplayName() + ").",
                rLabRecent.getRecordedAt(), null, null, null));
    }

    private PollutionReading createReading(long stationId, Long sensorId,
                                           double pm25, double pm10, double no2, double so2, double co, double o3,
                                           double temp, double humidity, LocalDateTime recordedAt)
            throws DatabaseConnectionException {
        PollutionReading reading = new PollutionReading(
                0L, stationId, sensorId, pm25, pm10, no2, so2, co, o3, temp, humidity,
                0, null, null, false, 2L, recordedAt);
        AQIResult result = aqiCalculator.calculateAQI(reading);
        reading.setAqiValue(result.getOverallAqi());
        reading.setAqiCategory(result.getCategory());
        reading.setDominantPollutant(result.getDominantPollutant());
        return readingDAO.save(reading);
    }
}
