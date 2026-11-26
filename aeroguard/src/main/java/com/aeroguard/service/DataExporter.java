package com.aeroguard.service;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

public interface DataExporter {

    String getFormatName();

    String getFileExtension();

    void export(List<PollutionReading> readings, Map<Long, MonitoringStation> stationMap,
                String reportTitle, Path destination) throws AeroGuardException;
}
