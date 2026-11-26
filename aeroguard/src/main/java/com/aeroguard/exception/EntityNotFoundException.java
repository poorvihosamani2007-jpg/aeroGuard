package com.aeroguard.exception;

/**
 * Thrown when a requested entity (station, sensor, reading, alert, user) cannot be found.
 */
public class EntityNotFoundException extends AeroGuardException {

    public EntityNotFoundException(String message) {
        super(message);
    }
}
