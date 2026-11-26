package com.aeroguard.service;

import com.aeroguard.dao.StationDAO;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.EntityNotFoundException;
import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.MonitoringStation;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class StationService {

    private final StationDAO stationDAO;

    public StationService(StationDAO stationDAO) {
        this.stationDAO = stationDAO;
    }

    public MonitoringStation addStation(MonitoringStation station) throws AeroGuardException {
        station.validate();
        Optional<MonitoringStation> existing = stationDAO.findByCode(station.getStationCode().trim());
        if (existing.isPresent()) {
            throw new InvalidReadingException("Station code '" + station.getStationCode() + "' already exists.");
        }
        station.setStationCode(station.getStationCode().trim().toUpperCase());
        station.setName(station.getName().trim());
        station.setZone(station.getZone().trim());
        return stationDAO.save(station);
    }

    public void updateStation(MonitoringStation station) throws AeroGuardException {
        station.validate();
        Optional<MonitoringStation> existingCode = stationDAO.findByCode(station.getStationCode().trim());
        if (existingCode.isPresent() && existingCode.get().getId() != station.getId()) {
            throw new InvalidReadingException("Another station already uses code '" + station.getStationCode() + "'.");
        }
        station.setStationCode(station.getStationCode().trim().toUpperCase());
        station.setName(station.getName().trim());
        station.setZone(station.getZone().trim());
        if (!stationDAO.update(station)) {
            throw new EntityNotFoundException("Monitoring station #" + station.getId() + " not found.");
        }
    }

    public void deleteStation(long stationId) throws AeroGuardException {
        if (!stationDAO.deleteById(stationId)) {
            throw new EntityNotFoundException("Monitoring station #" + stationId + " not found.");
        }
    }

    public List<MonitoringStation> getAllStations() throws AeroGuardException {
        return stationDAO.findAll();
    }

    public List<MonitoringStation> searchStations(String keyword) throws AeroGuardException {
        return stationDAO.search(keyword);
    }

    public MonitoringStation getStationById(long id) throws AeroGuardException {
        return stationDAO.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Monitoring station #" + id + " not found."));
    }

    public Map<Long, MonitoringStation> getStationMap() throws AeroGuardException {
        Map<Long, MonitoringStation> map = new HashMap<>();
        for (MonitoringStation st : stationDAO.findAll()) {
            map.put(st.getId(), st);
        }
        return map;
    }
}
