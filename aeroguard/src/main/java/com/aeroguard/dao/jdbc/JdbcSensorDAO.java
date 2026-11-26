package com.aeroguard.dao.jdbc;

import com.aeroguard.config.DatabaseManager;
import com.aeroguard.dao.SensorDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.Sensor;
import com.aeroguard.model.enums.PollutantType;
import com.aeroguard.model.enums.SensorStatus;
import com.aeroguard.model.enums.SensorType;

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

public class JdbcSensorDAO implements SensorDAO {

    private final DatabaseManager db = DatabaseManager.getInstance();

    @Override
    public Sensor save(Sensor entity) throws DatabaseConnectionException {
        String sql = "INSERT INTO sensors (station_id, sensor_code, model_name, sensor_type, "
                + "measured_pollutant, unit, status, last_calibrated_at, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, entity.getStationId());
            ps.setString(2, entity.getSensorCode());
            ps.setString(3, entity.getModelName());
            ps.setString(4, entity.getSensorType().name());
            ps.setString(5, entity.getMeasuredPollutant().name());
            ps.setString(6, entity.getUnit());
            ps.setString(7, entity.getStatus().name());
            if (entity.getLastCalibratedAt() != null) {
                ps.setTimestamp(8, Timestamp.valueOf(entity.getLastCalibratedAt()));
            } else {
                ps.setNull(8, Types.TIMESTAMP);
            }
            ps.setTimestamp(9, Timestamp.valueOf(
                    entity.getCreatedAt() != null ? entity.getCreatedAt() : LocalDateTime.now()));
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    entity.setId(keys.getLong(1));
                }
            }
            return entity;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to save sensor: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<Sensor> findById(Long id) throws DatabaseConnectionException {
        String sql = "SELECT * FROM sensors WHERE sensor_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find sensor by ID: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<Sensor> findByCode(String sensorCode) throws DatabaseConnectionException {
        String sql = "SELECT * FROM sensors WHERE sensor_code = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, sensorCode);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find sensor by code: " + e.getMessage(), e);
        }
    }

    @Override
    public List<Sensor> findByStationId(long stationId) throws DatabaseConnectionException {
        String sql = "SELECT * FROM sensors WHERE station_id = ? ORDER BY sensor_id ASC";
        List<Sensor> list = new ArrayList<>();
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
            throw new DatabaseConnectionException("Failed to list sensors for station: " + e.getMessage(), e);
        }
    }

    @Override
    public List<Sensor> findAll() throws DatabaseConnectionException {
        String sql = "SELECT * FROM sensors ORDER BY sensor_id ASC";
        List<Sensor> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to list sensors: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean update(Sensor entity) throws DatabaseConnectionException {
        String sql = "UPDATE sensors SET station_id = ?, sensor_code = ?, model_name = ?, "
                + "sensor_type = ?, measured_pollutant = ?, unit = ?, status = ?, last_calibrated_at = ? "
                + "WHERE sensor_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, entity.getStationId());
            ps.setString(2, entity.getSensorCode());
            ps.setString(3, entity.getModelName());
            ps.setString(4, entity.getSensorType().name());
            ps.setString(5, entity.getMeasuredPollutant().name());
            ps.setString(6, entity.getUnit());
            ps.setString(7, entity.getStatus().name());
            if (entity.getLastCalibratedAt() != null) {
                ps.setTimestamp(8, Timestamp.valueOf(entity.getLastCalibratedAt()));
            } else {
                ps.setNull(8, Types.TIMESTAMP);
            }
            ps.setLong(9, entity.getId());
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to update sensor: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean deleteById(Long id) throws DatabaseConnectionException {
        String sql = "DELETE FROM sensors WHERE sensor_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to delete sensor: " + e.getMessage(), e);
        }
    }

    private Sensor mapRow(ResultSet rs) throws SQLException {
        Timestamp calTs = rs.getTimestamp("last_calibrated_at");
        Timestamp createdTs = rs.getTimestamp("created_at");
        return Sensor.createByType(
                rs.getLong("sensor_id"),
                rs.getLong("station_id"),
                rs.getString("sensor_code"),
                rs.getString("model_name"),
                SensorType.valueOf(rs.getString("sensor_type")),
                PollutantType.valueOf(rs.getString("measured_pollutant")),
                rs.getString("unit"),
                SensorStatus.valueOf(rs.getString("status")),
                calTs != null ? calTs.toLocalDateTime() : null,
                createdTs != null ? createdTs.toLocalDateTime() : LocalDateTime.now()
        );
    }
}
