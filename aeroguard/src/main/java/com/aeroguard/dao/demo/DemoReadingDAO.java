package com.aeroguard.dao.demo;

import com.aeroguard.dao.ReadingDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

public class DemoReadingDAO implements ReadingDAO {

    private static final String FILE_NAME = "readings.tsv";
    private static final String HEADER =
            "reading_id\tstation_id\tsensor_id\tpm25\tpm10\tno2\tso2\tco\to3\ttemperature\thumidity\taqi_value\taqi_category\tdominant_pollutant\tis_simulated\trecorded_by\trecorded_at";

    private final FileStorageManager storage;

    public DemoReadingDAO(FileStorageManager storage) {
        this.storage = storage;
    }

    @Override
    public synchronized PollutionReading save(PollutionReading entity) throws DatabaseConnectionException {
        List<PollutionReading> all = findAll();
        long nextId = all.stream().mapToLong(PollutionReading::getId).max().orElse(0L) + 1L;
        if (entity.getId() <= 0) {
            entity.setId(nextId);
        }
        if (entity.getRecordedAt() == null) {
            entity.setRecordedAt(LocalDateTime.now());
        }
        all.add(entity);
        persistAll(all);
        return entity;
    }

    @Override
    public synchronized Optional<PollutionReading> findById(Long id) throws DatabaseConnectionException {
        return findAll().stream().filter(r -> r.getId() == id).findFirst();
    }

    @Override
    public synchronized List<PollutionReading> findAll() throws DatabaseConnectionException {
        List<PollutionReading> list = new ArrayList<>();
        for (String[] row : storage.readRows(FILE_NAME)) {
            if (row.length < 17) {
                continue;
            }
            Long sensorId = (row[2] == null || row[2].isBlank()) ? null : Long.parseLong(row[2]);
            Long recordedBy = (row[15] == null || row[15].isBlank()) ? null : Long.parseLong(row[15]);
            list.add(new PollutionReading(
                    Long.parseLong(row[0]),
                    Long.parseLong(row[1]),
                    sensorId,
                    Double.parseDouble(row[3]),
                    Double.parseDouble(row[4]),
                    Double.parseDouble(row[5]),
                    Double.parseDouble(row[6]),
                    Double.parseDouble(row[7]),
                    Double.parseDouble(row[8]),
                    Double.parseDouble(row[9]),
                    Double.parseDouble(row[10]),
                    Integer.parseInt(row[11]),
                    AQICategory.valueOf(row[12]),
                    PollutantType.valueOf(row[13]),
                    Boolean.parseBoolean(row[14]),
                    recordedBy,
                    DateTimeUtil.parseIso(row[16])
            ));
        }
        list.sort(Comparator.comparing(PollutionReading::getRecordedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(Comparator.comparingLong(PollutionReading::getId).reversed()));
        return list;
    }

    @Override
    public synchronized List<PollutionReading> findByStationId(long stationId) throws DatabaseConnectionException {
        return findAll().stream()
                .filter(r -> r.getStationId() == stationId)
                .collect(Collectors.toList());
    }

    @Override
    public synchronized List<PollutionReading> findByDateRange(LocalDateTime from, LocalDateTime to)
            throws DatabaseConnectionException {
        return findFiltered(null, from, to);
    }

    @Override
    public synchronized List<PollutionReading> findFiltered(Long stationId, LocalDateTime from, LocalDateTime to)
            throws DatabaseConnectionException {
        return findAll().stream()
                .filter(r -> stationId == null || stationId <= 0 || r.getStationId() == stationId)
                .filter(r -> from == null || (r.getRecordedAt() != null && !r.getRecordedAt().isBefore(from)))
                .filter(r -> to == null || (r.getRecordedAt() != null && !r.getRecordedAt().isAfter(to)))
                .collect(Collectors.toList());
    }

    @Override
    public synchronized Optional<PollutionReading> findLatestByStationId(long stationId)
            throws DatabaseConnectionException {
        return findByStationId(stationId).stream().findFirst();
    }

    @Override
    public synchronized boolean update(PollutionReading entity) throws DatabaseConnectionException {
        List<PollutionReading> all = findAll();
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
        List<PollutionReading> all = findAll();
        boolean removed = all.removeIf(r -> r.getId() == id);
        if (removed) {
            persistAll(all);
        }
        return removed;
    }

    private void persistAll(List<PollutionReading> readings) throws DatabaseConnectionException {
        List<String[]> rows = new ArrayList<>(readings.size());
        for (PollutionReading r : readings) {
            rows.add(new String[]{
                    String.valueOf(r.getId()),
                    String.valueOf(r.getStationId()),
                    r.getSensorId() != null ? String.valueOf(r.getSensorId()) : null,
                    String.valueOf(r.getPm25()),
                    String.valueOf(r.getPm10()),
                    String.valueOf(r.getNo2()),
                    String.valueOf(r.getSo2()),
                    String.valueOf(r.getCo()),
                    String.valueOf(r.getO3()),
                    String.valueOf(r.getTemperature()),
                    String.valueOf(r.getHumidity()),
                    String.valueOf(r.getAqiValue()),
                    r.getAqiCategory().name(),
                    r.getDominantPollutant().name(),
                    String.valueOf(r.isSimulated()),
                    r.getRecordedBy() != null ? String.valueOf(r.getRecordedBy()) : null,
                    DateTimeUtil.formatIso(r.getRecordedAt())
            });
        }
        storage.writeRows(FILE_NAME, HEADER, rows);
    }
}
