package com.aeroguard.dao;

import com.aeroguard.exception.DatabaseConnectionException;
import com.aeroguard.model.AppSetting;

import java.util.List;
import java.util.Optional;

public interface SettingsDAO {

    Optional<AppSetting> findByKey(String key) throws DatabaseConnectionException;

    List<AppSetting> findAll() throws DatabaseConnectionException;

    void upsert(AppSetting setting) throws DatabaseConnectionException;
}
