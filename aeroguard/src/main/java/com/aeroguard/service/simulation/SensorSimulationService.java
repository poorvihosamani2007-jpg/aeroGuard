package com.aeroguard.service.simulation;

import com.aeroguard.model.GasSensor;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.ParticulateSensor;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SimulationScenario;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.service.ReadingService;
import com.aeroguard.service.SensorService;
import com.aeroguard.service.StationService;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

/**
 * Multithreaded background sensor simulator using ScheduledExecutorService.
 * Invokes polymorphic Sensor.simulateMeasurement(scenario) across active campus stations
 * without blocking the JavaFX Application Thread.
 */
public class SensorSimulationService {

    public interface SimulationListener {
        void onReadingGenerated(MonitoringStation station, PollutionReading reading, PollutionAlert alert);

        void onSimulationError(String errorMessage);
    }

    private final StationService stationService;
    private final SensorService sensorService;
    private final ReadingService readingService;

    private final ScheduledExecutorService executor;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private final AtomicInteger generatedCount = new AtomicInteger(0);
    private final CopyOnWriteArrayList<SimulationListener> listeners = new CopyOnWriteArrayList<>();

    private volatile ScheduledFuture<?> scheduledTask;
    private volatile SimulationScenario currentScenario = SimulationScenario.NORMAL;
    private volatile int currentIntervalSec = 5;

    public SensorSimulationService(StationService stationService, SensorService sensorService,
                                   ReadingService readingService) {
        this.stationService = stationService;
        this.sensorService = sensorService;
        this.readingService = readingService;
        this.executor = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "AeroGuard-Sensor-Simulator");
            t.setDaemon(true);
            return t;
        });
    }

    public void addListener(SimulationListener listener) {
        if (listener != null && !listeners.contains(listener)) {
            listeners.add(listener);
        }
    }

    public void removeListener(SimulationListener listener) {
        listeners.remove(listener);
    }

    public synchronized void start(SimulationScenario scenario, int intervalSeconds) {
        if (running.get()) {
            stop();
        }
        this.currentScenario = scenario != null ? scenario : SimulationScenario.NORMAL;
        this.currentIntervalSec = Math.max(2, intervalSeconds);
        this.running.set(true);
        this.scheduledTask = executor.scheduleAtFixedRate(
                this::runSingleTickSafe,
                0,
                this.currentIntervalSec,
                TimeUnit.SECONDS
        );
    }

    public synchronized void stop() {
        running.set(false);
        if (scheduledTask != null) {
            scheduledTask.cancel(false);
            scheduledTask = null;
        }
    }

    public void triggerManualBurst(SimulationScenario scenario) {
        SimulationScenario prev = this.currentScenario;
        this.currentScenario = scenario != null ? scenario : SimulationScenario.NORMAL;
        executor.execute(() -> {
            try {
                runSingleTickSafe();
            } finally {
                if (!running.get()) {
                    this.currentScenario = prev;
                }
            }
        });
    }

    public void shutdown() {
        stop();
        executor.shutdownNow();
    }

    public boolean isRunning() {
        return running.get();
    }

    public SimulationScenario getCurrentScenario() {
        return currentScenario;
    }

    public int getCurrentIntervalSec() {
        return currentIntervalSec;
    }

    public int getGeneratedCount() {
        return generatedCount.get();
    }

    private void runSingleTickSafe() {
        try {
            List<MonitoringStation> activeStations = stationService.getAllStations().stream()
                    .filter(s -> s.getStatus() == StationStatus.ACTIVE)
                    .collect(Collectors.toList());
            if (activeStations.isEmpty()) {
                return;
            }

            ThreadLocalRandom rng = ThreadLocalRandom.current();
            MonitoringStation station = activeStations.get(rng.nextInt(activeStations.size()));
            List<Sensor> stationSensors = sensorService.getSensorsByStation(station.getId());

            Map<PollutantType, Double> values = new EnumMap<>(PollutantType.class);
            Long primarySensorId = null;

            // Runtime polymorphism: invoke simulateMeasurement() on station's registered sensors
            for (Sensor sensor : stationSensors) {
                if (sensor.getStatus() == SensorStatus.ONLINE || sensor.getStatus() == SensorStatus.CALIBRATING) {
                    values.put(sensor.getMeasuredPollutant(), sensor.simulateMeasurement(currentScenario));
                    if (primarySensorId == null) {
                        primarySensorId = sensor.getId();
                    }
                }
            }

            // Fill remaining pollutants using virtual ParticulateSensor / GasSensor instances
            for (PollutantType type : PollutantType.values()) {
                if (!values.containsKey(type)) {
                    Sensor virtualSensor = (type == PollutantType.PM2_5 || type == PollutantType.PM10)
                            ? new ParticulateSensor(station.getId(), "SIM-" + type.name(), "Virtual", type, SensorStatus.ONLINE)
                            : new GasSensor(station.getId(), "SIM-" + type.name(), "Virtual", type, SensorStatus.ONLINE);
                    values.put(type, virtualSensor.simulateMeasurement(currentScenario));
                }
            }

            double temp = Math.round(rng.nextDouble(23.5, 36.8) * 10.0) / 10.0;
            double humidity = Math.round(rng.nextDouble(38.0, 78.0) * 10.0) / 10.0;

            PollutionReading reading = new PollutionReading(
                    station.getId(),
                    primarySensorId,
                    values.get(PollutantType.PM2_5),
                    values.get(PollutantType.PM10),
                    values.get(PollutantType.NO2),
                    values.get(PollutantType.SO2),
                    values.get(PollutantType.CO),
                    values.get(PollutantType.O3),
                    temp,
                    humidity,
                    true,
                    null
            );

            ReadingService.RecordedOutcome outcome = readingService.recordReading(reading);
            generatedCount.incrementAndGet();

            PollutionAlert alert = outcome.getTriggeredAlert().orElse(null);
            for (SimulationListener listener : listeners) {
                listener.onReadingGenerated(station, outcome.getReading(), alert);
            }
        } catch (Exception e) {
            for (SimulationListener listener : listeners) {
                listener.onSimulationError("Simulation tick failed: " + e.getMessage());
            }
        }
    }
}
