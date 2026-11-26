package com.aeroguard.dao.jdbc;

import com.aeroguard.config.DatabaseManager;
import com.aeroguard.dao.StationDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.MonitoringStation;
import com.aeroguard.model.enums.StationStatus;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class JdbcStationDAO implements StationDAO {

    private final DatabaseManager db = DatabaseManager.getInstance();

    @Override
    public MonitoringStation save(MonitoringStation entity) throws DatabaseConnectionException {
        String sql = "INSERT INTO monitoring_stations "
                + "(station_code, name, zone, latitude, longitude, status, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?)";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, entity.getStationCode());
            ps.setString(2, entity.getName());
            ps.setString(3, entity.getZone());
            ps.setDouble(4, entity.getLatitude());
            ps.setDouble(5, entity.getLongitude());
            ps.setString(6, entity.getStatus().name());
            ps.setTimestamp(7, Timestamp.valueOf(
                    entity.getCreatedAt() != null ? entity.getCreatedAt() : LocalDateTime.now()));
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    entity.setId(keys.getLong(1));
                }
            }
            return entity;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to save monitoring station: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<MonitoringStation> findById(Long id) throws DatabaseConnectionException {
        String sql = "SELECT * FROM monitoring_stations WHERE station_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find station by ID: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<MonitoringStation> findByCode(String stationCode) throws DatabaseConnectionException {
        String sql = "SELECT * FROM monitoring_stations WHERE station_code = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, stationCode);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find station by code: " + e.getMessage(), e);
        }
    }

    @Override
    public List<MonitoringStation> findAll() throws DatabaseConnectionException {
        String sql = "SELECT * FROM monitoring_stations ORDER BY station_id ASC";
        List<MonitoringStation> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to list monitoring stations: " + e.getMessage(), e);
        }
    }

    @Override
    public List<MonitoringStation> search(String keyword) throws DatabaseConnectionException {
        String sql = "SELECT * FROM monitoring_stations "
                + "WHERE LOWER(station_code) LIKE ? OR LOWER(name) LIKE ? OR LOWER(zone) LIKE ? "
                + "ORDER BY station_id ASC";
        String like = "%" + (keyword == null ? "" : keyword.trim().toLowerCase()) + "%";
        List<MonitoringStation> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, like);
            ps.setString(2, like);
            ps.setString(3, like);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(mapRow(rs));
                }
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to search monitoring stations: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean update(MonitoringStation entity) throws DatabaseConnectionException {
        String sql = "UPDATE monitoring_stations SET station_code = ?, name = ?, zone = ?, "
                + "latitude = ?, longitude = ?, status = ? WHERE station_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, entity.getStationCode());
            ps.setString(2, entity.getName());
            ps.setString(3, entity.getZone());
            ps.setDouble(4, entity.getLatitude());
            ps.setDouble(5, entity.getLongitude());
            ps.setString(6, entity.getStatus().name());
            ps.setLong(7, entity.getId());
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to update monitoring station: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean deleteById(Long id) throws DatabaseConnectionException {
        String sql = "DELETE FROM monitoring_stations WHERE station_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to delete monitoring station: " + e.getMessage(), e);
        }
    }

    private MonitoringStation mapRow(ResultSet rs) throws SQLException {
        Timestamp ts = rs.getTimestamp("created_at");
        return new MonitoringStation(
                rs.getLong("station_id"),
                rs.getString("station_code"),
                rs.getString("name"),
                rs.getString("zone"),
                rs.getDouble("latitude"),
                rs.getDouble("longitude"),
                StationStatus.valueOf(rs.getString("status")),
                ts != null ? ts.toLocalDateTime() : LocalDateTime.now()
        );
    }
}
