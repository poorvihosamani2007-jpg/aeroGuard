package com.aeroguard.exception;

/**
 * Thrown when pollutant readings, environmental inputs, or entity fields fail validation.
 */
public class InvalidReadingException extends AeroGuardException {

    public InvalidReadingException(String message) {
        super(message);
    }
}
