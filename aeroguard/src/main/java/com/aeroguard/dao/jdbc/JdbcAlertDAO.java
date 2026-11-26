package com.aeroguard.dao.jdbc;

import com.aeroguard.config.DatabaseManager;
import com.aeroguard.dao.AlertDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.PollutionAlert;
import com.aeroguard.model.enums.AlertSeverity;
import com.aeroguard.model.enums.AlertStatus;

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

public class JdbcAlertDAO implements AlertDAO {

    private final DatabaseManager db = DatabaseManager.getInstance();

    @Override
    public PollutionAlert save(PollutionAlert entity) throws DatabaseConnectionException {
        String sql = "INSERT INTO pollution_alerts "
                + "(station_id, reading_id, aqi_value, severity, status, message, "
                + "triggered_at, resolved_by, resolved_at, resolution_notes) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, entity.getStationId());
            ps.setLong(2, entity.getReadingId());
            ps.setInt(3, entity.getAqiValue());
            ps.setString(4, entity.getSeverity().name());
            ps.setString(5, entity.getStatus().name());
            ps.setString(6, entity.getMessage());
            ps.setTimestamp(7, Timestamp.valueOf(
                    entity.getTriggeredAt() != null ? entity.getTriggeredAt() : LocalDateTime.now()));
            if (entity.getResolvedBy() != null) {
                ps.setLong(8, entity.getResolvedBy());
            } else {
                ps.setNull(8, Types.INTEGER);
            }
            if (entity.getResolvedAt() != null) {
                ps.setTimestamp(9, Timestamp.valueOf(entity.getResolvedAt()));
            } else {
                ps.setNull(9, Types.TIMESTAMP);
            }
            ps.setString(10, entity.getResolutionNotes());
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    entity.setId(keys.getLong(1));
                }
            }
            return entity;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to save alert: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<PollutionAlert> findById(Long id) throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_alerts WHERE alert_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find alert by ID: " + e.getMessage(), e);
        }
    }

    @Override
    public List<PollutionAlert> findAll() throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_alerts ORDER BY triggered_at DESC, alert_id DESC";
        return queryList(sql);
    }

    @Override
    public List<PollutionAlert> findByStatus(AlertStatus status) throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_alerts WHERE status = ? "
                + "ORDER BY triggered_at DESC, alert_id DESC";
        List<PollutionAlert> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, status.name());
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(mapRow(rs));
                }
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to list alerts by status: " + e.getMessage(), e);
        }
    }

    @Override
    public List<PollutionAlert> findActiveAlerts() throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_alerts WHERE status IN ('OPEN', 'ACKNOWLEDGED') "
                + "ORDER BY triggered_at DESC, alert_id DESC";
        return queryList(sql);
    }

    @Override
    public List<PollutionAlert> findByStationId(long stationId) throws DatabaseConnectionException {
        String sql = "SELECT * FROM pollution_alerts WHERE station_id = ? "
                + "ORDER BY triggered_at DESC, alert_id DESC";
        List<PollutionAlert> list = new ArrayList<>();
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
            throw new DatabaseConnectionException("Failed to list alerts for station: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean update(PollutionAlert entity) throws DatabaseConnectionException {
        String sql = "UPDATE pollution_alerts SET status = ?, message = ?, "
                + "resolved_by = ?, resolved_at = ?, resolution_notes = ? WHERE alert_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, entity.getStatus().name());
            ps.setString(2, entity.getMessage());
            if (entity.getResolvedBy() != null) {
                ps.setLong(3, entity.getResolvedBy());
            } else {
                ps.setNull(3, Types.INTEGER);
            }
            if (entity.getResolvedAt() != null) {
                ps.setTimestamp(4, Timestamp.valueOf(entity.getResolvedAt()));
            } else {
                ps.setNull(4, Types.TIMESTAMP);
            }
            ps.setString(5, entity.getResolutionNotes());
            ps.setLong(6, entity.getId());
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to update alert: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean deleteById(Long id) throws DatabaseConnectionException {
        String sql = "DELETE FROM pollution_alerts WHERE alert_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to delete alert: " + e.getMessage(), e);
        }
    }

    private List<PollutionAlert> queryList(String sql) throws DatabaseConnectionException {
        List<PollutionAlert> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to query alerts: " + e.getMessage(), e);
        }
    }

    private PollutionAlert mapRow(ResultSet rs) throws SQLException {
        long resolvedByRaw = rs.getLong("resolved_by");
        Long resolvedBy = rs.wasNull() ? null : resolvedByRaw;
        Timestamp triggeredTs = rs.getTimestamp("triggered_at");
        Timestamp resolvedTs = rs.getTimestamp("resolved_at");
        return new PollutionAlert(
                rs.getLong("alert_id"),
                rs.getLong("station_id"),
                rs.getLong("reading_id"),
                rs.getInt("aqi_value"),
                AlertSeverity.valueOf(rs.getString("severity")),
                AlertStatus.valueOf(rs.getString("status")),
                rs.getString("message"),
                triggeredTs != null ? triggeredTs.toLocalDateTime() : LocalDateTime.now(),
                resolvedBy,
                resolvedTs != null ? resolvedTs.toLocalDateTime() : null,
                rs.getString("resolution_notes")
        );
    }
}
