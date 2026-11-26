package com.aeroguard.dao;

import com.aeroguard.exception.DatabaseConnectionException;

import java.util.List;
import java.util.Optional;

/**
 * Generic DAO contract defining standard CRUD persistence operations.
 */
public interface CrudRepository<T, ID> {

    T save(T entity) throws DatabaseConnectionException;

    Optional<T> findById(ID id) throws DatabaseConnectionException;

    List<T> findAll() throws DatabaseConnectionException;

    boolean update(T entity) throws DatabaseConnectionException;

    boolean deleteById(ID id) throws DatabaseConnectionException;
}
