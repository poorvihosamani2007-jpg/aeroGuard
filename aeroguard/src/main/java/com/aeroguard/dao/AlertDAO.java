package com.aeroguard.dao;

import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.enums.AlertStatus;

import java.util.List;

public interface AlertDAO extends CrudRepository<PollutionAlert, Long> {

    List<PollutionAlert> findByStatus(AlertStatus status) throws DatabaseConnectionException;

    List<PollutionAlert> findActiveAlerts() throws DatabaseConnectionException;

    List<PollutionAlert> findByStationId(long stationId) throws DatabaseConnectionException;
}
