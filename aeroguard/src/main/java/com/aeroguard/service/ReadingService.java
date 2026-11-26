package com.aeroguard.service;

import com.aeroguard.dao.AlertDAO;
import com.aeroguard.dao.ReadingDAO;
import com.aeroguard.dao.StationDAO;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.EntityNotFoundException;
import com.aeroguard.model.AQIResult;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.util.ValidationUtil;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Orchestrates pollution reading validation, AQI calculation, persistence, and automatic alerting.
 * Demonstrates compile-time polymorphism via overloaded getReadings(...) methods.
 */
public class ReadingService {

    private final ReadingDAO readingDAO;
    private final StationDAO stationDAO;
    private final AlertDAO alertDAO;
    private final AQICalculator aqiCalculator;
    private final AlertEvaluator alertEvaluator;
    private final SettingsService settingsService;

    public ReadingService(ReadingDAO readingDAO, StationDAO stationDAO, AlertDAO alertDAO,
                          AQICalculator aqiCalculator, AlertEvaluator alertEvaluator,
                          SettingsService settingsService) {
        this.readingDAO = readingDAO;
        this.stationDAO = stationDAO;
        this.alertDAO = alertDAO;
        this.aqiCalculator = aqiCalculator;
        this.alertEvaluator = alertEvaluator;
        this.settingsService = settingsService;
    }

    public static final class RecordedOutcome {
        private final PollutionReading reading;
        private final PollutionAlert triggeredAlert;

        public RecordedOutcome(PollutionReading reading, PollutionAlert triggeredAlert) {
            this.reading = reading;
            this.triggeredAlert = triggeredAlert;
        }

        public PollutionReading getReading() {
            return reading;
        }

        public Optional<PollutionAlert> getTriggeredAlert() {
            return Optional.ofNullable(triggeredAlert);
        }
    }

    public RecordedOutcome recordReading(PollutionReading reading) throws AeroGuardException {
        reading.validate();
        MonitoringStation station = stationDAO.findById(reading.getStationId())
                .orElseThrow(() -> new EntityNotFoundException(
                        "Monitoring station #" + reading.getStationId() + " does not exist."));

        AQIResult aqiResult = aqiCalculator.calculateAQI(reading);
        reading.setAqiValue(aqiResult.getOverallAqi());
        reading.setAqiCategory(aqiResult.getCategory());
        reading.setDominantPollutant(aqiResult.getDominantPollutant());
        if (reading.getRecordedAt() == null) {
            reading.setRecordedAt(LocalDateTime.now());
        }

        PollutionReading saved = readingDAO.save(reading);

        int threshold = settingsService.getAlertAqiThreshold();
        Optional<PollutionAlert> alertOpt = alertEvaluator.evaluate(saved, station, threshold);
        PollutionAlert savedAlert = null;
        if (alertOpt.isPresent()) {
            savedAlert = alertDAO.save(alertOpt.get());
        }

        return new RecordedOutcome(saved, savedAlert);
    }

    public AQIResult previewAQI(PollutionReading draft) throws AeroGuardException {
        draft.validate();
        return aqiCalculator.calculateAQI(draft);
    }

    public void deleteReading(long readingId) throws AeroGuardException {
        if (!readingDAO.deleteById(readingId)) {
            throw new EntityNotFoundException("Reading #" + readingId + " not found.");
        }
    }

    public List<PollutionReading> getAllReadings() throws AeroGuardException {
        return readingDAO.findAll();
    }

    // Overloaded query #1: by station
    public List<PollutionReading> getReadings(long stationId) throws AeroGuardException {
        return readingDAO.findByStationId(stationId);
    }

    // Overloaded query #2: by station + date range
    public List<PollutionReading> getReadings(Long stationId, LocalDate fromDate, LocalDate toDate)
            throws AeroGuardException {
        ValidationUtil.validateDateRange(fromDate, toDate);
        LocalDateTime from = fromDate != null ? fromDate.atStartOfDay() : null;
        LocalDateTime to = toDate != null ? toDate.atTime(LocalTime.MAX) : null;
        return readingDAO.findFiltered(stationId, from, to);
    }

    // Overloaded query #3: by station + dominant pollutant + date range
    public List<PollutionReading> getReadings(Long stationId, PollutantType dominantPollutant,
                                              LocalDate fromDate, LocalDate toDate) throws AeroGuardException {
        List<PollutionReading> base = getReadings(stationId, fromDate, toDate);
        if (dominantPollutant == null) {
            return base;
        }
        return base.stream()
                .filter(r -> r.getDominantPollutant() == dominantPollutant)
                .collect(Collectors.toList());
    }

    // Overloaded query #4: by station + AQI category
    public List<PollutionReading> getReadings(Long stationId, AQICategory category) throws AeroGuardException {
        List<PollutionReading> base = (stationId == null || stationId <= 0)
                ? readingDAO.findAll()
                : readingDAO.findByStationId(stationId);
        if (category == null) {
            return base;
        }
        return base.stream()
                .filter(r -> r.getAqiCategory() == category)
                .collect(Collectors.toList());
    }

    public Optional<PollutionReading> getLatestReadingForStation(long stationId) throws AeroGuardException {
        return readingDAO.findLatestByStationId(stationId);
    }
}
