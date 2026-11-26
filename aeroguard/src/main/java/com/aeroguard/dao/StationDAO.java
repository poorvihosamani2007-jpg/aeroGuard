package com.aeroguard.dao;

import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.MonitoringStation;

import java.util.List;
import java.util.Optional;

public interface StationDAO extends CrudRepository<MonitoringStation, Long> {

    Optional<MonitoringStation> findByCode(String stationCode) throws DatabaseConnectionException;

    List<MonitoringStation> search(String keyword) throws DatabaseConnectionException;
}
