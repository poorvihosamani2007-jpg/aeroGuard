package com.aeroguard.config;

import com.aeroguard.exception.DatabaseConnectionException;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/**
 * JDBC connection factory and connectivity verifier for MySQL (aeroguard_db).
 * Opens fresh managed connections per DAO operation for safe use with try-with-resources.
 */
public final class DatabaseManager {

    private static final DatabaseManager INSTANCE = new DatabaseManager();

    private DatabaseManager() {
    }

    public static DatabaseManager getInstance() {
        return INSTANCE;
    }

    public Connection getConnection() throws DatabaseConnectionException {
        AppConfig config = AppConfig.getInstance();
        String url = config.getDbUrl();
        String user = config.getDbUser();
        String password = config.getDbPassword();

        if (user == null || user.isBlank() || "your_mysql_username".equalsIgnoreCase(user)) {
            throw new DatabaseConnectionException(
                    "MySQL credentials are not configured. Set AEROGUARD_DB_URL, AEROGUARD_DB_USER, and AEROGUARD_DB_PASSWORD."
            );
        }

        try {
            return DriverManager.getConnection(url, user, password);
        } catch (SQLException e) {
            throw new DatabaseConnectionException(
                    "Unable to connect to MySQL database at " + url + ": " + e.getMessage(), e
            );
        }
    }

    public boolean testConnection() {
        try (Connection conn = getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT 1");
             ResultSet rs = ps.executeQuery()) {
            return rs.next();
        } catch (Exception e) {
            return false;
        }
    }
}
