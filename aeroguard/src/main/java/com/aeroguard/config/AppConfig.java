package com.aeroguard.config;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;
import java.util.Properties;

/**
 * Loads application and database configuration from:
 * 1. System environment variables (highest priority)
 * 2. Local .env file in working directory
 * 3. Bundled /config/db.properties defaults (lowest priority, no credentials)
 */
public final class AppConfig {

    public enum StorageMode {
        DEMO,
        MYSQL
    }

    public static final String ENV_STORAGE_MODE = "AEROGUARD_STORAGE_MODE";
    public static final String ENV_DEMO_DATA_DIR = "AEROGUARD_DEMO_DATA_DIR";
    public static final String ENV_DB_URL = "AEROGUARD_DB_URL";
    public static final String ENV_DB_USER = "AEROGUARD_DB_USER";
    public static final String ENV_DB_PASSWORD = "AEROGUARD_DB_PASSWORD";

    private final Properties defaults = new Properties();
    private final Map<String, String> dotEnvValues = new HashMap<>();

    private static final AppConfig INSTANCE = new AppConfig();

    private AppConfig() {
        loadBundledProperties();
        loadDotEnvIfPresent(Paths.get(".env"));
    }

    public static AppConfig getInstance() {
        return INSTANCE;
    }

    private void loadBundledProperties() {
        try (InputStream is = getClass().getResourceAsStream("/config/db.properties")) {
            if (is != null) {
                defaults.load(is);
            }
        } catch (IOException ignored) {
            // Fall back cleanly to built-in defaults
        }
    }

    private void loadDotEnvIfPresent(Path envPath) {
        if (!Files.exists(envPath)) {
            return;
        }
        try (BufferedReader reader = Files.newBufferedReader(envPath, StandardCharsets.UTF_8)) {
            String line;
            while ((line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("#") || !trimmed.contains("=")) {
                    continue;
                }
                int idx = trimmed.indexOf('=');
                String key = trimmed.substring(0, idx).trim();
                String value = trimmed.substring(idx + 1).trim();
                if ((value.startsWith("\"") && value.endsWith("\""))
                        || (value.startsWith("'") && value.endsWith("'"))) {
                    value = value.substring(1, value.length() - 1);
                }
                dotEnvValues.put(key, value);
            }
        } catch (IOException ignored) {
            // Optional file
        }
    }

    private String resolve(String envKey, String propKey, String fallback) {
        String env = System.getenv(envKey);
        if (env != null && !env.isBlank()) {
            return env.trim();
        }
        String dotEnv = dotEnvValues.get(envKey);
        if (dotEnv != null && !dotEnv.isBlank()) {
            return dotEnv.trim();
        }
        String prop = defaults.getProperty(propKey);
        if (prop != null && !prop.isBlank()) {
            return prop.trim();
        }
        return fallback;
    }

    public StorageMode getStorageMode() {
        String mode = resolve(ENV_STORAGE_MODE, "storage.mode", "DEMO");
        if ("MYSQL".equalsIgnoreCase(mode) && isMySqlConfigured()) {
            return StorageMode.MYSQL;
        }
        return StorageMode.DEMO;
    }

    public boolean isMySqlRequested() {
        String mode = resolve(ENV_STORAGE_MODE, "storage.mode", "DEMO");
        return "MYSQL".equalsIgnoreCase(mode);
    }

    public boolean isMySqlConfigured() {
        String url = getDbUrl();
        String user = getDbUser();
        return url != null && !url.isBlank()
                && user != null && !user.isBlank()
                && !"your_mysql_username".equalsIgnoreCase(user);
    }

    public String getDbUrl() {
        return resolve(ENV_DB_URL, "db.url",
                "jdbc:mysql://localhost:3306/aeroguard_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC");
    }

    public String getDbUser() {
        return resolve(ENV_DB_USER, "db.user", "");
    }

    public String getDbPassword() {
        return resolve(ENV_DB_PASSWORD, "db.password", "");
    }

    public Path getDemoDataDirectory() {
        String dir = resolve(ENV_DEMO_DATA_DIR, "demo.data.dir", "aeroguard-data");
        return Paths.get(dir);
    }
}
