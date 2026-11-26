package com.aeroguard.service;

import com.aeroguard.exception.AuthenticationException;
import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.ParticulateSensor;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.AlertStatus;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.model.enums.UserRole;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * End-to-end integration tests verifying Demo Mode local file persistence across restarts,
 * CRUD operations, automatic alert creation, alert resolution, and CSV/Text file exports.
 */
class DemoPersistenceAndWorkflowTest {

    @TempDir
    Path tempDir;

    @Test
    void testFullWorkflowAndRestartPersistence() throws Exception {
        ServiceContainer session1 = new ServiceContainer(tempDir, true);

        // 1. Authentication
        User admin = session1.getAuthService().login("admin", "admin123");
        assertEquals(UserRole.ADMIN, admin.getRole());
        assertTrue(admin.canManageStations());
        assertThrows(AuthenticationException.class, () -> session1.getAuthService().login("admin", "wrong"));

        // 2. Station CRUD
        MonitoringStation created = session1.getStationService().addStation(
                new MonitoringStation("STN-TEST-99", "Engineering Annex", "East Wing",
                        12.974, 77.598, StationStatus.ACTIVE));
        assertTrue(created.getId() > 0);

        // 3. Sensor CRUD + Calibration
        Sensor sensor = session1.getSensorService().addSensor(
                new ParticulateSensor(created.getId(), "SNS-TEST-99", "SPS30",
                        PollutantType.PM2_5, SensorStatus.OFFLINE));
        session1.getSensorService().calibrateSensor(sensor.getId());

        // 4. Reading Validation + Auto AQI + Auto Alert
        PollutionReading invalid = new PollutionReading(
                created.getId(), sensor.getId(), -5.0, 40, 20, 10, 1.0, 30, 28, 55, false, admin.getId());
        assertThrows(InvalidReadingException.class, () -> session1.getReadingService().recordReading(invalid));

        PollutionReading highPollution = new PollutionReading(
                created.getId(), sensor.getId(), 160.0, 290.0, 140.0, 45.0, 5.2, 85.0, 34.0, 44.0,
                false, admin.getId());
        ReadingService.RecordedOutcome outcome = session1.getReadingService().recordReading(highPollution);
        assertTrue(outcome.getReading().getAqiValue() >= 300);
        assertTrue(outcome.getTriggeredAlert().isPresent());

        // 5. Acknowledge & Resolve Alert
        PollutionAlert alert = outcome.getTriggeredAlert().get();
        session1.getAlertService().acknowledgeAlert(alert.getId(), admin);
        PollutionAlert resolved = session1.getAlertService().resolveAlert(alert.getId(), admin, "Mitigated");
        assertEquals(AlertStatus.RESOLVED, resolved.getStatus());

        // 6. Export CSV & Summary TXT
        Path csvFile = tempDir.resolve("export.csv");
        Path txtFile = tempDir.resolve("summary.txt");
        int exportedCount = session1.getReportService().exportCsv(created.getId(), null, null, csvFile);
        session1.getReportService().exportTextSummary(created.getId(), null, null, txtFile);
        assertEquals(1, exportedCount);
        assertTrue(Files.exists(csvFile));
        assertTrue(Files.readString(csvFile).contains("STN-TEST-99"));
        assertTrue(Files.exists(txtFile));
        session1.shutdown();

        // 7. Simulate full application restart with a brand-new ServiceContainer pointing to same folder
        ServiceContainer session2 = new ServiceContainer(tempDir, true);
        List<MonitoringStation> reloadedStations = session2.getStationService().searchStations("STN-TEST-99");
        assertEquals(1, reloadedStations.size());
        assertEquals("Engineering Annex", reloadedStations.get(0).getName());

        List<PollutionReading> reloadedReadings = session2.getReadingService().getReadings(created.getId());
        assertEquals(1, reloadedReadings.size());
        assertEquals(outcome.getReading().getAqiValue(), reloadedReadings.get(0).getAqiValue());
        session2.shutdown();
    }
}
