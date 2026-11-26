package com.aeroguard.service;

import com.aeroguard.dao.SensorDAO;
import com.aeroguard.dao.StationDAO;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.EntityNotFoundException;
import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.Sensor;

import java.util.List;
import java.util.Optional;

public class SensorService {

    private final SensorDAO sensorDAO;
    private final StationDAO stationDAO;

    public SensorService(SensorDAO sensorDAO, StationDAO stationDAO) {
        this.sensorDAO = sensorDAO;
        this.stationDAO = stationDAO;
    }

    public Sensor addSensor(Sensor sensor) throws AeroGuardException {
        sensor.validate();
        if (stationDAO.findById(sensor.getStationId()).isEmpty()) {
            throw new EntityNotFoundException("Assigned monitoring station does not exist.");
        }
        Optional<Sensor> existing = sensorDAO.findByCode(sensor.getSensorCode().trim());
        if (existing.isPresent()) {
            throw new InvalidReadingException("Sensor code '" + sensor.getSensorCode() + "' already exists.");
        }
        sensor.setSensorCode(sensor.getSensorCode().trim().toUpperCase());
        sensor.setModelName(sensor.getModelName().trim());
        return sensorDAO.save(sensor);
    }

    public void updateSensor(Sensor sensor) throws AeroGuardException {
        sensor.validate();
        Optional<Sensor> existing = sensorDAO.findByCode(sensor.getSensorCode().trim());
        if (existing.isPresent() && existing.get().getId() != sensor.getId()) {
            throw new InvalidReadingException("Another sensor already uses code '" + sensor.getSensorCode() + "'.");
        }
        sensor.setSensorCode(sensor.getSensorCode().trim().toUpperCase());
        sensor.setModelName(sensor.getModelName().trim());
        if (!sensorDAO.update(sensor)) {
            throw new EntityNotFoundException("Sensor #" + sensor.getId() + " not found.");
        }
    }

    public void calibrateSensor(long sensorId) throws AeroGuardException {
        Sensor sensor = sensorDAO.findById(sensorId)
                .orElseThrow(() -> new EntityNotFoundException("Sensor #" + sensorId + " not found."));
        sensor.calibrate();
        sensorDAO.update(sensor);
    }

    public void deleteSensor(long sensorId) throws AeroGuardException {
        if (!sensorDAO.deleteById(sensorId)) {
            throw new EntityNotFoundException("Sensor #" + sensorId + " not found.");
        }
    }

    public List<Sensor> getAllSensors() throws AeroGuardException {
        return sensorDAO.findAll();
    }

    public List<Sensor> getSensorsByStation(long stationId) throws AeroGuardException {
        return sensorDAO.findByStationId(stationId);
    }
}
