package com.aeroguard.dao.demo;

import com.aeroguard.dao.StationDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.enums.StationStatus;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

public class DemoStationDAO implements StationDAO {

    private static final String FILE_NAME = "stations.tsv";
    private static final String HEADER = "station_id\tstation_code\tname\tzone\tlatitude\tlongitude\tstatus\tcreated_at";

    private final FileStorageManager storage;

    public DemoStationDAO(FileStorageManager storage) {
        this.storage = storage;
    }

    @Override
    public synchronized MonitoringStation save(MonitoringStation entity) throws DatabaseConnectionException {
        List<MonitoringStation> all = findAll();
        long nextId = all.stream().mapToLong(MonitoringStation::getId).max().orElse(0L) + 1L;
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
    public synchronized Optional<MonitoringStation> findById(Long id) throws DatabaseConnectionException {
        return findAll().stream().filter(s -> s.getId() == id).findFirst();
    }

    @Override
    public synchronized Optional<MonitoringStation> findByCode(String stationCode) throws DatabaseConnectionException {
        if (stationCode == null) {
            return Optional.empty();
        }
        return findAll().stream()
                .filter(s -> s.getStationCode().equalsIgnoreCase(stationCode.trim()))
                .findFirst();
    }

    @Override
    public synchronized List<MonitoringStation> findAll() throws DatabaseConnectionException {
        List<MonitoringStation> list = new ArrayList<>();
        for (String[] row : storage.readRows(FILE_NAME)) {
            if (row.length < 8) {
                continue;
            }
            list.add(new MonitoringStation(
                    Long.parseLong(row[0]),
                    row[1],
                    row[2],
                    row[3],
                    Double.parseDouble(row[4]),
                    Double.parseDouble(row[5]),
                    StationStatus.valueOf(row[6]),
                    DateTimeUtil.parseIso(row[7])
            ));
        }
        return list;
    }

    @Override
    public synchronized List<MonitoringStation> search(String keyword) throws DatabaseConnectionException {
        if (keyword == null || keyword.isBlank()) {
            return findAll();
        }
        String term = keyword.trim().toLowerCase();
        return findAll().stream()
                .filter(s -> s.getStationCode().toLowerCase().contains(term)
                        || s.getName().toLowerCase().contains(term)
                        || s.getZone().toLowerCase().contains(term))
                .collect(Collectors.toList());
    }

    @Override
    public synchronized boolean update(MonitoringStation entity) throws DatabaseConnectionException {
        List<MonitoringStation> all = findAll();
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
        List<MonitoringStation> all = findAll();
        boolean removed = all.removeIf(s -> s.getId() == id);
        if (removed) {
            persistAll(all);
        }
        return removed;
    }

    private void persistAll(List<MonitoringStation> stations) throws DatabaseConnectionException {
        List<String[]> rows = new ArrayList<>(stations.size());
        for (MonitoringStation s : stations) {
            rows.add(new String[]{
                    String.valueOf(s.getId()),
                    s.getStationCode(),
                    s.getName(),
                    s.getZone(),
                    String.valueOf(s.getLatitude()),
                    String.valueOf(s.getLongitude()),
                    s.getStatus().name(),
                    DateTimeUtil.formatIso(s.getCreatedAt())
            });
        }
        storage.writeRows(FILE_NAME, HEADER, rows);
    }
}
