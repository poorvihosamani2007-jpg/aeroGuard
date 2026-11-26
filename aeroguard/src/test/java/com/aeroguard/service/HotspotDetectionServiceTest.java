package com.aeroguard.service;

import com.aeroguard.model.HotspotSummary;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.StationStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class HotspotDetectionServiceTest {

    @Test
    void testHotspotRankingOrdersHighestPollutionFirst() {
        HotspotDetectionService service = new HotspotDetectionService(null, null, null);
        Map<Long, MonitoringStation> stations = new HashMap<>();
        stations.put(1L, new MonitoringStation(1L, "STN-1", "Main Gate", "Traffic", 12.97, 77.59, StationStatus.ACTIVE, LocalDateTime.now()));
        stations.put(2L, new MonitoringStation(2L, "STN-2", "Green Park", "Park", 12.96, 77.58, StationStatus.ACTIVE, LocalDateTime.now()));

        List<PollutionReading> readings = Arrays.asList(
                new PollutionReading(1L, 1L, null, 150, 280, 140, 30, 4.0, 70, 32, 48, 330, AQICategory.VERY_POOR, PollutantType.PM2_5, false, 1L, LocalDateTime.now()),
                new PollutionReading(2L, 1L, null, 130, 260, 120, 25, 3.5, 65, 31, 50, 308, AQICategory.VERY_POOR, PollutantType.PM2_5, false, 1L, LocalDateTime.now()),
                new PollutionReading(3L, 2L, null, 18, 35, 20, 8, 0.5, 30, 26, 68, 35, AQICategory.GOOD, PollutantType.PM10, false, 1L, LocalDateTime.now())
        );

        List<HotspotSummary> ranked = service.rankHotspots(readings, stations, 150);
        assertEquals(2, ranked.size());
        assertEquals("Main Gate", ranked.get(0).getStationName());
        assertEquals("Green Park", ranked.get(1).getStationName());
        assertTrue(ranked.get(0).getHotspotScore() > ranked.get(1).getHotspotScore());
        assertEquals("CRITICAL HOTSPOT", ranked.get(0).getRiskLevel());
        assertEquals("LOW RISK", ranked.get(1).getRiskLevel());
    }
}
