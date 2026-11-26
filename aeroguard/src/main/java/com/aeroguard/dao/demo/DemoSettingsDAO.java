package com.aeroguard.dao.demo;

import com.aeroguard.dao.SettingsDAO;
import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.AppSetting;
import com.aeroguard.util.DateTimeUtil;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class DemoSettingsDAO implements SettingsDAO {

    private static final String FILE_NAME = "settings.tsv";
    private static final String HEADER = "setting_key\tsetting_value\tdescription\tupdated_at";

    private final FileStorageManager storage;

    public DemoSettingsDAO(FileStorageManager storage) {
        this.storage = storage;
    }

    @Override
    public synchronized Optional<AppSetting> findByKey(String key) throws DatabaseConnectionException {
        return findAll().stream().filter(s -> s.getKey().equals(key)).findFirst();
    }

    @Override
    public synchronized List<AppSetting> findAll() throws DatabaseConnectionException {
        List<AppSetting> list = new ArrayList<>();
        for (String[] row : storage.readRows(FILE_NAME)) {
            if (row.length < 4) {
                continue;
            }
            list.add(new AppSetting(
                    row[0],
                    row[1],
                    row[2],
                    DateTimeUtil.parseIso(row[3])
            ));
        }
        return list;
    }

    @Override
    public synchronized void upsert(AppSetting setting) throws DatabaseConnectionException {
        List<AppSetting> all = findAll();
        setting.setUpdatedAt(LocalDateTime.now());
        boolean updated = false;
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).getKey().equals(setting.getKey())) {
                all.set(i, setting);
                updated = true;
                break;
            }
        }
        if (!updated) {
            all.add(setting);
        }
        List<String[]> rows = new ArrayList<>(all.size());
        for (AppSetting s : all) {
            rows.add(new String[]{
                    s.getKey(),
                    s.getValue(),
                    s.getDescription(),
                    DateTimeUtil.formatIso(s.getUpdatedAt())
            });
        }
        storage.writeRows(FILE_NAME, HEADER, rows);
    }
}
