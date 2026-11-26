package com.aeroguard.dao;

import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.Sensor;

import java.util.List;
import java.util.Optional;

public interface SensorDAO extends CrudRepository<Sensor, Long> {

    List<Sensor> findByStationId(long stationId) throws DatabaseConnectionException;

    Optional<Sensor> findByCode(String sensorCode) throws DatabaseConnectionException;
}
