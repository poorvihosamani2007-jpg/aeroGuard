package com.aeroguard.exception;

/**
 * Thrown when database connectivity or SQL/storage operations fail.
 */
public class DatabaseConnectionException extends AeroGuardException {

    public DatabaseConnectionException(String message) {
        super(message);
    }

    public DatabaseConnectionException(String message, Throwable cause) {
        super(message, cause);
    }
}
