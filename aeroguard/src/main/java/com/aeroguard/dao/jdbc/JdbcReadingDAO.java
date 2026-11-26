package com.aeroguard.dao.jdbc;

import com.aeroguard.config.DatabaseManager;
import com.aeroguard.dao.ReadingDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.PollutionReading;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class JdbcReadingDAO implements ReadingDAO {

    private final DatabaseManager db = DatabaseManager.getInstance();

    @Override
    public PollutionReading save(PollutionReading entity) throws DatabaseConnectionException {
        String sql = "INSERT INTO pollution_readings "
                + "(station_id, sensor_id, pm25, pm10, no2, so2, co, o3, temperature, humidity, "
                + "aqi_value, aqi_category, dominant_pollutant, is_simulated, recorded_by, recorded_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, entity.getStationId());
            if (entity.getSensorId() != null) {
                ps.setLong(2, entity.getSensorId());
            } else {
                ps.setNull(2, Types.INTEGER);
            }
            ps.setDouble(3, entity.getPm25());
            ps.setDouble(4, entity.getPm10());
            ps.setDouble(5, entity.getNo2());
            ps.setDouble(6, entity.getSo2());
            ps.setDouble(7, entity.getCo());
            ps.setDouble(8, entity.getO3());
            ps.setDouble(9, entity.getTemperature());
            ps.setDouble(10, entity.getHumidity());
            ps.setInt(11, entity.getAqiValue());
            ps.setString(12, entity.getAqiCategory().name());
            ps.setString(13, entity.getDominantPollutant().name());
            ps.setBoolean(14, entity.isSimulated());
            if (entity.getRecordedBy() != null) {
                ps.setLong(15, entity.getRecordedBy());
            } else {
                ps.setNull(15, Types.INTEGER);
            }
            LocalDateTime recordedAt = entity.getRecordedAt() != null
                    ? entity.getRecordedAt() : LocalDateTime.now();
            ps.setTimestamp(16, Timestamp.valueOf(recordedAt));
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    entity.setId(keys.getLong(1));
                }
            }
            return entity;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to save pollution reading: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<PollutionReading> findById(Long id) throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_readings WHERE reading_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find reading by ID: " + e.getMessage(), e);
        }
    }

    @Override
    public List<PollutionReading> findAll() throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_readings ORDER BY recorded_at DESC, reading_id DESC";
        return queryList(sql);
    }

    @Override
    public List<PollutionReading> findByStationId(long stationId) throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_readings WHERE station_id = ? "
                + "ORDER BY recorded_at DESC, reading_id DESC";
        List<PollutionReading> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, stationId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(mapRow(rs));
                }
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to fetch readings for station: " + e.getMessage(), e);
        }
    }

    @Override
    public List<PollutionReading> findByDateRange(LocalDateTime from, LocalDateTime to)
            throws DatabaseConnectionException {
        return findFiltered(null, from, to);
    }

    @Override
    public List<PollutionReading> findFiltered(Long stationId, LocalDateTime from, LocalDateTime to)
            throws DatabaseConnectionException {
        StringBuilder sql = new StringBuilder("SELECT * FROM pollution_readings WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (stationId != null && stationId > 0) {
            sql.append(" AND station_id = ?");
            params.add(stationId);
        }
        if (from != null) {
            sql.append(" AND recorded_at >= ?");
            params.add(Timestamp.valueOf(from));
        }
        if (to != null) {
            sql.append(" AND recorded_at <= ?");
            params.add(Timestamp.valueOf(to));
        }
        sql.append(" ORDER BY recorded_at DESC, reading_id DESC");

        List<PollutionReading> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql.toString())) {
            for (int i = 0; i < params.size(); i++) {
                Object param = params.get(i);
                if (param instanceof Long) {
                    ps.setLong(i + 1, (Long) param);
                } else if (param instanceof Timestamp) {
                    ps.setTimestamp(i + 1, (Timestamp) param);
                }
            }
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(mapRow(rs));
                }
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to filter readings: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<PollutionReading> findLatestByStationId(long stationId) throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_readings WHERE station_id = ? "
                + "ORDER BY recorded_at DESC, reading_id DESC LIMIT 1";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, stationId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find latest reading: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean update(PollutionReading entity) throws DatabaseConnectionException {
        String sql = "UPDATE pollution_readings SET station_id = ?, sensor_id = ?, "
                + "pm25 = ?, pm10 = ?, no2 = ?, so2 = ?, co = ?, o3 = ?, temperature = ?, humidity = ?, "
                + "aqi_value = ?, aqi_category = ?, dominant_pollutant = ?, is_simulated = ? "
                + "WHERE reading_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, entity.getStationId());
            if (entity.getSensorId() != null) {
                ps.setLong(2, entity.getSensorId());
            } else {
                ps.setNull(2, Types.INTEGER);
            }
            ps.setDouble(3, entity.getPm25());
            ps.setDouble(4, entity.getPm10());
            ps.setDouble(5, entity.getNo2());
            ps.setDouble(6, entity.getSo2());
            ps.setDouble(7, entity.getCo());
            ps.setDouble(8, entity.getO3());
            ps.setDouble(9, entity.getTemperature());
            ps.setDouble(10, entity.getHumidity());
            ps.setInt(11, entity.getAqiValue());
            ps.setString(12, entity.getAqiCategory().name());
            ps.setString(13, entity.getDominantPollutant().name());
            ps.setBoolean(14, entity.isSimulated());
            ps.setLong(15, entity.getId());
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to update reading: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean deleteById(Long id) throws DatabaseConnectionException {
        String sql = "DELETE FROM pollution_readings WHERE reading_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to delete reading: " + e.getMessage(), e);
        }
    }

    private List<PollutionReading> queryList(String sql) throws DatabaseConnectionException {
        List<PollutionReading> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to query readings: " + e.getMessage(), e);
        }
    }

    private PollutionReading mapRow(ResultSet rs) throws SQLException {
        long sensorRaw = rs.getLong("sensor_id");
        Long sensorId = rs.wasNull() ? null : sensorRaw;
        long userRaw = rs.getLong("recorded_by");
        Long recordedBy = rs.wasNull() ? null : userRaw;
        Timestamp ts = rs.getTimestamp("recorded_at");

        return new PollutionReading(
                rs.getLong("reading_id"),
                rs.getLong("station_id"),
                sensorId,
                rs.getDouble("pm25"),
                rs.getDouble("pm10"),
                rs.getDouble("no2"),
                rs.getDouble("so2"),
                rs.getDouble("co"),
                rs.getDouble("o3"),
                rs.getDouble("temperature"),
                rs.getDouble("humidity"),
                rs.getInt("aqi_value"),
                AQICategory.valueOf(rs.getString("aqi_category")),
                PollutantType.valueOf(rs.getString("dominant_pollutant")),
                rs.getBoolean("is_simulated"),
                recordedBy,
                ts != null ? ts.toLocalDateTime() : LocalDateTime.now()
        );
    }
}
