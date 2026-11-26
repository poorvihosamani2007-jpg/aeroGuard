package com.aeroguard.service;

import com.aeroguard.config.AppConfig;
import com.aeroguard.config.RepositoryFactory;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.service.impl.HealthRecommendationEngine;
import com.aeroguard.service.impl.StandardAQICalculator;
import com.aeroguard.service.impl.ThresholdAlertEvaluator;
import com.aeroguard.service.simulation.SensorSimulationService;

import java.nio.file.Path;

/**
 * Dependency wiring container composing DAO repositories and business services cleanly.
 */
public class ServiceContainer {

    private final RepositoryFactory repositoryFactory;
    private final AQICalculator aqiCalculator;
    private final AlertEvaluator alertEvaluator;
    private final RecommendationProvider recommendationProvider;
    private final AuthService authService;
    private final StationService stationService;
    private final SensorService sensorService;
    private final SettingsService settingsService;
    private final ReadingService readingService;
    private final AlertService alertService;
    private final AnalyticsService analyticsService;
    private final HotspotDetectionService hotspotDetectionService;
    private final ReportService reportService;
    private final SensorSimulationService simulationService;

    public ServiceContainer() throws DatabaseConnectionException {
        this.aqiCalculator = new StandardAQICalculator();
        this.repositoryFactory = new RepositoryFactory(AppConfig.getInstance(), aqiCalculator);
        this.alertEvaluator = new ThresholdAlertEvaluator();
        this.recommendationProvider = new HealthRecommendationEngine();
        this.authService = new AuthService(repositoryFactory.getUserDAO());
        this.stationService = new StationService(repositoryFactory.getStationDAO());
        this.sensorService = new SensorService(repositoryFactory.getSensorDAO(), repositoryFactory.getStationDAO());
        this.settingsService = new SettingsService(repositoryFactory.getSettingsDAO());
        this.readingService = new ReadingService(
                repositoryFactory.getReadingDAO(),
                repositoryFactory.getStationDAO(),
                repositoryFactory.getAlertDAO(),
                aqiCalculator,
                alertEvaluator,
                settingsService
        );
        this.alertService = new AlertService(repositoryFactory.getAlertDAO());
        this.analyticsService = new AnalyticsService(readingService, stationService);
        this.hotspotDetectionService = new HotspotDetectionService(readingService, stationService, settingsService);
        this.reportService = new ReportService(readingService, stationService, settingsService);
        this.simulationService = new SensorSimulationService(stationService, sensorService, readingService);
    }

    /**
     * Test-friendly constructor using an isolated temporary demo directory.
     */
    public ServiceContainer(Path demoDataDir, boolean seedData) throws DatabaseConnectionException {
        this.aqiCalculator = new StandardAQICalculator();
        this.repositoryFactory = new RepositoryFactory(demoDataDir, aqiCalculator, seedData);
        this.alertEvaluator = new ThresholdAlertEvaluator();
        this.recommendationProvider = new HealthRecommendationEngine();
        this.authService = new AuthService(repositoryFactory.getUserDAO());
        this.stationService = new StationService(repositoryFactory.getStationDAO());
        this.sensorService = new SensorService(repositoryFactory.getSensorDAO(), repositoryFactory.getStationDAO());
        this.settingsService = new SettingsService(repositoryFactory.getSettingsDAO());
        this.readingService = new ReadingService(
                repositoryFactory.getReadingDAO(),
                repositoryFactory.getStationDAO(),
                repositoryFactory.getAlertDAO(),
                aqiCalculator,
                alertEvaluator,
                settingsService
        );
        this.alertService = new AlertService(repositoryFactory.getAlertDAO());
        this.analyticsService = new AnalyticsService(readingService, stationService);
        this.hotspotDetectionService = new HotspotDetectionService(readingService, stationService, settingsService);
        this.reportService = new ReportService(readingService, stationService, settingsService);
        this.simulationService = new SensorSimulationService(stationService, sensorService, readingService);
    }

    public RepositoryFactory getRepositoryFactory() {
        return repositoryFactory;
    }

    public AQICalculator getAqiCalculator() {
        return aqiCalculator;
    }

    public RecommendationProvider getRecommendationProvider() {
        return recommendationProvider;
    }

    public AuthService getAuthService() {
        return authService;
    }

    public StationService getStationService() {
        return stationService;
    }

    public SensorService getSensorService() {
        return sensorService;
    }

    public SettingsService getSettingsService() {
        return settingsService;
    }

    public ReadingService getReadingService() {
        return readingService;
    }

    public AlertService getAlertService() {
        return alertService;
    }

    public AnalyticsService getAnalyticsService() {
        return analyticsService;
    }

    public HotspotDetectionService getHotspotDetectionService() {
        return hotspotDetectionService;
    }

    public ReportService getReportService() {
        return reportService;
    }

    public SensorSimulationService getSimulationService() {
        return simulationService;
    }

    public void shutdown() {
        simulationService.shutdown();
    }
}
