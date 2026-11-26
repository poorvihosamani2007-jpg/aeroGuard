package com.aeroguard.dao.jdbc;

import com.aeroguard.config.DatabaseManager;
import com.aeroguard.dao.UserDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.UserRole;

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

public class JdbcUserDAO implements UserDAO {

    private final DatabaseManager db = DatabaseManager.getInstance();

    @Override
    public User save(User entity) throws DatabaseConnectionException {
        String sql = "INSERT INTO users (username, password_hash, full_name, role, is_active, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?)";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, entity.getUsername());
            ps.setString(2, entity.getPasswordHash());
            ps.setString(3, entity.getFullName());
            ps.setString(4, entity.getRole().name());
            ps.setBoolean(5, entity.isActive());
            ps.setTimestamp(6, Timestamp.valueOf(
                    entity.getCreatedAt() != null ? entity.getCreatedAt() : LocalDateTime.now()));
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    entity.setId(keys.getLong(1));
                }
            }
            return entity;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to save user: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<User> findById(Long id) throws DatabaseConnectionException {
        String sql = "SELECT * FROM users WHERE user_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find user by ID: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<User> findByUsername(String username) throws DatabaseConnectionException {
        String sql = "SELECT * FROM users WHERE username = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, username);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to find user by username: " + e.getMessage(), e);
        }
    }

    @Override
    public List<User> findAll() throws DatabaseConnectionException {
        String sql = "SELECT * FROM users ORDER BY user_id ASC";
        List<User> list = new ArrayList<>();
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to fetch users: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean update(User entity) throws DatabaseConnectionException {
        String sql = "UPDATE users SET username = ?, password_hash = ?, full_name = ?, role = ?, is_active = ? "
                + "WHERE user_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, entity.getUsername());
            ps.setString(2, entity.getPasswordHash());
            ps.setString(3, entity.getFullName());
            ps.setString(4, entity.getRole().name());
            ps.setBoolean(5, entity.isActive());
            ps.setLong(6, entity.getId());
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to update user: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean deleteById(Long id) throws DatabaseConnectionException {
        String sql = "DELETE FROM users WHERE user_id = ?";
        try (Connection conn = db.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new DatabaseConnectionException("Failed to delete user: " + e.getMessage(), e);
        }
    }

    private User mapRow(ResultSet rs) throws SQLException {
        Timestamp ts = rs.getTimestamp("created_at");
        return User.createByRole(
                rs.getLong("user_id"),
                rs.getString("username"),
                rs.getString("password_hash"),
                rs.getString("full_name"),
                UserRole.valueOf(rs.getString("role")),
                rs.getBoolean("is_active"),
                ts != null ? ts.toLocalDateTime() : LocalDateTime.now()
        );
    }
}
