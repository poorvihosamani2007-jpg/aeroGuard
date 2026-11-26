package com.aeroguard.service.impl;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.service.DataExporter;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/**
 * Abstract template base class handling file lifecycle and exception wrapping for report exporters.
 * Demonstrates Abstraction and Runtime Polymorphism (Template Method pattern).
 */
public abstract class AbstractReportGenerator implements DataExporter {

    @Override
    public final void export(List<PollutionReading> readings,
                             Map<Long, MonitoringStation> stationMap,
                             String reportTitle,
                             Path destination) throws AeroGuardException {
        if (destination == null) {
            throw new AeroGuardException("Export destination file path is required.");
        }
        try {
            Path parent = destination.getParent();
            if (parent != null) {
                Files.createDirectories(parent);
            }
            try (BufferedWriter writer = Files.newBufferedWriter(destination, StandardCharsets.UTF_8)) {
                writeHeader(writer, reportTitle);
                writeBody(writer, readings, stationMap);
                writeFooter(writer, readings);
            }
        } catch (IOException e) {
            throw new AeroGuardException("Failed to write " + getFormatName() + " report: " + e.getMessage(), e);
        }
    }

    protected abstract void writeHeader(BufferedWriter writer, String reportTitle) throws IOException;

    protected abstract void writeBody(BufferedWriter writer, List<PollutionReading> readings,
                                      Map<Long, MonitoringStation> stationMap) throws IOException;

    protected void writeFooter(BufferedWriter writer, List<PollutionReading> readings) throws IOException {
        // Optional hook for subclasses
    }
}
