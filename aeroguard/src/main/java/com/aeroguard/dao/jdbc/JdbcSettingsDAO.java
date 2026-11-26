package com.aeroguard.dao.jdbc;

import com.aeroguard.config.DatabaseManager;
import com.aeroguard.dao.SettingsDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.AppSetting;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class JdbcSettingsDAO implements SettingsDAO {

    private final DatabaseManager db = DatabaseManager.getInstance();

    @Override
    public Optional<AppSetting> findByKey(String key) throws DatabaseConnectionException {
        String sql = "SELECT * FROM app_settings WHERE setting_key = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, key);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to fetch setting: " + e.getMessage(), e);
        }
    }

    @Override
    public List<AppSetting> findAll() throws DatabaseConnectionException {
        String sql = "SELECT * FROM app_settings ORDER BY setting_key ASC";
        List<AppSetting> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to list settings: " + e.getMessage(), e);
        }
    }

    @Override
    public void upsert(AppSetting setting) throws DatabaseConnectionException {
        String sql = "INSERT INTO app_settings (setting_key, setting_value, description, updated_at) "
                + "VALUES (?, ?, ?, ?) "
                + "ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), "
                + "description = VALUES(description), updated_at = VALUES(updated_at)";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, setting.getKey());
            ps.setString(2, setting.getValue());
            ps.setString(3, setting.getDescription());
            ps.setTimestamp(4, Timestamp.valueOf(LocalDateTime.now()));
            ps.executeUpdate();
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to save setting: " + e.getMessage(), e);
        }
    }

    private AppSetting mapRow(ResultSet rs) throws SQLException {
        Timestamp ts = rs.getTimestamp("updated_at");
        return new AppSetting(
                rs.getString("setting_key"),
                rs.getString("setting_value"),
                rs.getString("description"),
                ts != null ? ts.toLocalDateTime() : LocalDateTime.now()
        );
    }
}
