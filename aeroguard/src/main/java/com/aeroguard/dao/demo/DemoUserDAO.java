package com.aeroguard.dao.demo;

import com.aeroguard.dao.UserDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.User;
import com.aeroguard.model.enums.UserRole;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class DemoUserDAO implements UserDAO {

    private static final String FILE_NAME = "users.tsv";
    private static final String HEADER = "user_id\tusername\tpassword_hash\tfull_name\trole\tis_active\tcreated_at";

    private final FileStorageManager storage;

    public DemoUserDAO(FileStorageManager storage) {
        this.storage = storage;
    }

    @Override
    public synchronized User save(User entity) throws DatabaseConnectionException {
        List<User> all = findAll();
        long nextId = all.stream().mapToLong(User::getId).max().orElse(0L) + 1L;
        if (entity.getId() <= 0) {
            entity.setId(nextId);
        }
        if (entity.getCreatedAt() == null) {
            entity.setCreatedAt(LocalDateTime.now());
        }
        all.add(entity);
        persistAll(all);
        return entity;
    }

    @Override
    public synchronized Optional<User> findById(Long id) throws DatabaseConnectionException {
        return findAll().stream().filter(u -> u.getId() == id).findFirst();
    }

    @Override
    public synchronized Optional<User> findByUsername(String username) throws DatabaseConnectionException {
        if (username == null) {
            return Optional.empty();
        }
        return findAll().stream()
                .filter(u -> u.getUsername().equalsIgnoreCase(username.trim()))
                .findFirst();
    }

    @Override
    public synchronized List<User> findAll() throws DatabaseConnectionException {
        List<User> users = new ArrayList<>();
        for (String[] row : storage.readRows(FILE_NAME)) {
            if (row.length < 7) {
                continue;
            }
            users.add(User.createByRole(
                    Long.parseLong(row[0]),
                    row[1],
                    row[2],
                    row[3],
                    UserRole.valueOf(row[4]),
                    Boolean.parseBoolean(row[5]),
                    DateTimeUtil.parseIso(row[6])
            ));
        }
        return users;
    }

    @Override
    public synchronized boolean update(User entity) throws DatabaseConnectionException {
        List<User> all = findAll();
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).getId() == entity.getId()) {
                all.set(i, entity);
                persistAll(all);
                return true;
            }
        }
        return false;
    }

    @Override
    public synchronized boolean deleteById(Long id) throws DatabaseConnectionException {
        List<User> all = findAll();
        boolean removed = all.removeIf(u -> u.getId() == id);
        if (removed) {
            persistAll(all);
        }
        return removed;
    }

    private void persistAll(List<User> users) throws DatabaseConnectionException {
        List<String[]> rows = new ArrayList<>(users.size());
        for (User u : users) {
            rows.add(new String[]{
                    String.valueOf(u.getId()),
                    u.getUsername(),
                    u.getPasswordHash(),
                    u.getFullName(),
                    u.getRole().name(),
                    String.valueOf(u.isActive()),
                    DateTimeUtil.formatIso(u.getCreatedAt())
            });
        }
        storage.writeRows(FILE_NAME, HEADER, rows);
    }
}
