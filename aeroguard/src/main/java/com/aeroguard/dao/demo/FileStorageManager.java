package com.aeroguard.dao.demo;

import com.aeroguard.exception.DatabaseConnectionException;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;

/**
 * Thread-safe persistent local file storage engine used exclusively by Demo Mode DAOs.
 * Stores records as escaped UTF-8 tab-separated lines so all CRUD data persists across restarts
 * without requiring MySQL or external serialization libraries.
 */
public class FileStorageManager {

    private final Path baseDirectory;

    public FileStorageManager(Path baseDirectory) {
        this.baseDirectory = baseDirectory;
    }

    public Path getBaseDirectory() {
        return baseDirectory;
    }

    public synchronized boolean fileExists(String fileName) {
        return Files.exists(baseDirectory.resolve(fileName));
    }

    public synchronized List<String[]> readRows(String fileName) throws DatabaseConnectionException {
        Path file = baseDirectory.resolve(fileName);
        List<String[]> rows = new ArrayList<>();
        if (!Files.exists(file)) {
            return rows;
        }
        try (BufferedReader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank() || line.startsWith("#")) {
                    continue;
                }
                String[] rawCols = line.split("\t", -1);
                String[] decoded = new String[rawCols.length];
                for (int i = 0; i < rawCols.length; i++) {
                    decoded[i] = unescape(rawCols[i]);
                }
                rows.add(decoded);
            }
            return rows;
        } catch (IOException e) {
            throw new DatabaseConnectionException("Failed reading demo storage file " + fileName + ": " + e.getMessage(), e);
        }
    }

    public synchronized void writeRows(String fileName, String headerComment, List<String[]> rows)
            throws DatabaseConnectionException {
        try {
            Files.createDirectories(baseDirectory);
            Path target = baseDirectory.resolve(fileName);
            Path temp = baseDirectory.resolve(fileName + ".tmp");
            try (BufferedWriter writer = Files.newBufferedWriter(temp, StandardCharsets.UTF_8)) {
                if (headerComment != null && !headerComment.isBlank()) {
                    writer.write("# " + headerComment);
                    writer.newLine();
                }
                for (String[] row : rows) {
                    StringBuilder sb = new StringBuilder();
                    for (int i = 0; i < row.length; i++) {
                        if (i > 0) {
                            sb.append('\t');
                        }
                        sb.append(escape(row[i]));
                    }
                    writer.write(sb.toString());
                    writer.newLine();
                }
            }
            Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new DatabaseConnectionException("Failed writing demo storage file " + fileName + ": " + e.getMessage(), e);
        }
    }

    public synchronized void deleteAllDataFiles() throws DatabaseConnectionException {
        String[] files = {"users.tsv", "stations.tsv", "sensors.tsv", "readings.tsv", "alerts.tsv", "settings.tsv"};
        try {
            for (String f : files) {
                Files.deleteIfExists(baseDirectory.resolve(f));
            }
        } catch (IOException e) {
            throw new DatabaseConnectionException("Failed clearing demo data directory: " + e.getMessage(), e);
        }
    }

    public static String escape(String value) {
        if (value == null) {
            return "\\N";
        }
        return value.replace("\\", "\\\\")
                .replace("\t", "\\t")
                .replace("\r", "\\r")
                .replace("\n", "\\n");
    }

    public static String unescape(String value) {
        if ("\\N".equals(value)) {
            return null;
        }
        StringBuilder sb = new StringBuilder(value.length());
        boolean escaping = false;
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (escaping) {
                switch (c) {
                    case 't':
                        sb.append('\t');
                        break;
                    case 'r':
                        sb.append('\r');
                        break;
                    case 'n':
                        sb.append('\n');
                        break;
                    case '\\':
                    default:
                        sb.append(c);
                        break;
                }
                escaping = false;
            } else if (c == '\\') {
                escaping = true;
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }
}
