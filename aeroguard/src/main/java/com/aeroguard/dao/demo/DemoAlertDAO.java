package com.aeroguard.dao.demo;

import com.aeroguard.dao.AlertDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.enums.AlertSeverity;
import com.aeroguard.model.enums.AlertStatus;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

public class DemoAlertDAO implements AlertDAO {

    private static final String FILE_NAME = "alerts.tsv";
    private static final String HEADER =
            "alert_id\tstation_id\treading_id\taqi_value\tseverity\tstatus\tmessage\ttriggered_at\tresolved_by\tresolved_at\tresolution_notes";

    private final FileStorageManager storage;

    public DemoAlertDAO(FileStorageManager storage) {
        this.storage = storage;
    }

    @Override
    public synchronized PollutionAlert save(PollutionAlert entity) throws DatabaseConnectionException {
        List<PollutionAlert> all = findAll();
        long nextId = all.stream().mapToLong(PollutionAlert::getId).max().orElse(0L) + 1L;
        if (entity.getId() <= 0) {
            entity.setId(nextId);
        }
        if (entity.getTriggeredAt() == null) {
            entity.setTriggeredAt(LocalDateTime.now());
        }
        all.add(entity);
        persistAll(all);
        return entity;
    }

    @Override
    public synchronized Optional<PollutionAlert> findById(Long id) throws DatabaseConnectionException {
        return findAll().stream().filter(a -> a.getId() == id).findFirst();
    }

    @Override
    public synchronized List<PollutionAlert> findAll() throws DatabaseConnectionException {
        List<PollutionAlert> list = new ArrayList<>();
        for (String[] row : storage.readRows(FILE_NAME)) {
            if (row.length < 11) {
                continue;
            }
            Long resolvedBy = (row[8] == null || row[8].isBlank()) ? null : Long.parseLong(row[8]);
            list.add(new PollutionAlert(
                    Long.parseLong(row[0]),
                    Long.parseLong(row[1]),
                    Long.parseLong(row[2]),
                    Integer.parseInt(row[3]),
                    AlertSeverity.valueOf(row[4]),
                    AlertStatus.valueOf(row[5]),
                    row[6],
                    DateTimeUtil.parseIso(row[7]),
                    resolvedBy,
                    DateTimeUtil.parseIso(row[9]),
                    row[10]
            ));
        }
        list.sort(Comparator.comparing(PollutionAlert::getTriggeredAt, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(Comparator.comparingLong(PollutionAlert::getId).reversed()));
        return list;
    }

    @Override
    public synchronized List<PollutionAlert> findByStatus(AlertStatus status) throws DatabaseConnectionException {
        return findAll().stream()
                .filter(a -> a.getStatus() == status)
                .collect(Collectors.toList());
    }

    @Override
    public synchronized List<PollutionAlert> findActiveAlerts() throws DatabaseConnectionException {
        return findAll().stream()
                .filter(a -> a.getStatus() == AlertStatus.OPEN || a.getStatus() == AlertStatus.ACKNOWLEDGED)
                .collect(Collectors.toList());
    }

    @Override
    public synchronized List<PollutionAlert> findByStationId(long stationId) throws DatabaseConnectionException {
        return findAll().stream()
                .filter(a -> a.getStationId() == stationId)
                .collect(Collectors.toList());
    }

    @Override
    public synchronized boolean update(PollutionAlert entity) throws DatabaseConnectionException {
        List<PollutionAlert> all = findAll();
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
        List<PollutionAlert> all = findAll();
        boolean removed = all.removeIf(a -> a.getId() == id);
        if (removed) {
            persistAll(all);
        }
        return removed;
    }

    private void persistAll(List<PollutionAlert> alerts) throws DatabaseConnectionException {
        List<String[]> rows = new ArrayList<>(alerts.size());
        for (PollutionAlert a : alerts) {
            rows.add(new String[]{
                    String.valueOf(a.getId()),
                    String.valueOf(a.getStationId()),
                    String.valueOf(a.getReadingId()),
                    String.valueOf(a.getAqiValue()),
                    a.getSeverity().name(),
                    a.getStatus().name(),
                    a.getMessage(),
                    DateTimeUtil.formatIso(a.getTriggeredAt()),
                    a.getResolvedBy() != null ? String.valueOf(a.getResolvedBy()) : null,
                    a.getResolvedAt() != null ? DateTimeUtil.formatIso(a.getResolvedAt()) : null,
                    a.getResolutionNotes()
            });
        }
        storage.writeRows(FILE_NAME, HEADER, rows);
    }
}
