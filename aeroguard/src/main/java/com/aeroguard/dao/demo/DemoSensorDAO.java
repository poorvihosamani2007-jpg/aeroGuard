package com.aeroguard.dao.demo;

import com.aeroguard.dao.SensorDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

public class DemoSensorDAO implements SensorDAO {

    private static final String FILE_NAME = "sensors.tsv";
    private static final String HEADER =
            "sensor_id\tstation_id\tsensor_code\tmodel_name\tsensor_type\tmeasured_pollutant\tunit\tstatus\tlast_calibrated_at\tcreated_at";

    private final FileStorageManager storage;

    public DemoSensorDAO(FileStorageManager storage) {
        this.storage = storage;
    }

    @Override
    public synchronized Sensor save(Sensor entity) throws DatabaseConnectionException {
        List<Sensor> all = findAll();
        long nextId = all.stream().mapToLong(Sensor::getId).max().orElse(0L) + 1L;
        if (entity.getId() <= 0) {
            entity.setId(nextId);
        }
        if (entity.getCreatedAt() == null) {
            entity.setCreatedAt(LocalDateTime.now());
        }
        all.add(entity);
        persistAll(all);
        return entity;
    }

    @Override
    public synchronized Optional<Sensor> findById(Long id) throws DatabaseConnectionException {
        return findAll().stream().filter(s -> s.getId() == id).findFirst();
    }

    @Override
    public synchronized Optional<Sensor> findByCode(String sensorCode) throws DatabaseConnectionException {
        if (sensorCode == null) {
            return Optional.empty();
        }
        return findAll().stream()
                .filter(s -> s.getSensorCode().equalsIgnoreCase(sensorCode.trim()))
                .findFirst();
    }

    @Override
    public synchronized List<Sensor> findByStationId(long stationId) throws DatabaseConnectionException {
        return findAll().stream()
                .filter(s -> s.getStationId() == stationId)
                .collect(Collectors.toList());
    }

    @Override
    public synchronized List<Sensor> findAll() throws DatabaseConnectionException {
        List<Sensor> list = new ArrayList<>();
        for (String[] row : storage.readRows(FILE_NAME)) {
            if (row.length < 10) {
                continue;
            }
            list.add(Sensor.createByType(
                    Long.parseLong(row[0]),
                    Long.parseLong(row[1]),
                    row[2],
                    row[3],
                    SensorType.valueOf(row[4]),
                    PollutantType.valueOf(row[5]),
                    row[6],
                    SensorStatus.valueOf(row[7]),
                    DateTimeUtil.parseIso(row[8]),
                    DateTimeUtil.parseIso(row[9])
            ));
        }
        return list;
    }

    @Override
    public synchronized boolean update(Sensor entity) throws DatabaseConnectionException {
        List<Sensor> all = findAll();
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).getId() == entity.getId()) {
                all.set(i, entity);
                persistAll(all);
                return true;
            }
        }
        return false;
    }

    @Override
    public synchronized boolean deleteById(Long id) throws DatabaseConnectionException {
        List<Sensor> all = findAll();
        boolean removed = all.removeIf(s -> s.getId() == id);
        if (removed) {
            persistAll(all);
        }
        return removed;
    }

    private void persistAll(List<Sensor> sensors) throws DatabaseConnectionException {
        List<String[]> rows = new ArrayList<>(sensors.size());
        for (Sensor s : sensors) {
            rows.add(new String[]{
                    String.valueOf(s.getId()),
                    String.valueOf(s.getStationId()),
                    s.getSensorCode(),
                    s.getModelName(),
                    s.getSensorType().name(),
                    s.getMeasuredPollutant().name(),
                    s.getUnit(),
                    s.getStatus().name(),
                    s.getLastCalibratedAt() != null ? DateTimeUtil.formatIso(s.getLastCalibratedAt()) : null,
                    DateTimeUtil.formatIso(s.getCreatedAt())
            });
        }
        storage.writeRows(FILE_NAME, HEADER, rows);
    }
}
