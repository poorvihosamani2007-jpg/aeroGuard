package com.aeroguard.dao;

import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.PollutionReading;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ReadingDAO extends CrudRepository<PollutionReading, Long> {

    List<PollutionReading> findByStationId(long stationId) throws DatabaseConnectionException;

    List<PollutionReading> findByDateRange(LocalDateTime from, LocalDateTime to) throws DatabaseConnectionException;

    List<PollutionReading> findFiltered(Long stationId, LocalDateTime from, LocalDateTime to)
            throws DatabaseConnectionException;

    Optional<PollutionReading> findLatestByStationId(long stationId) throws DatabaseConnectionException;
}
