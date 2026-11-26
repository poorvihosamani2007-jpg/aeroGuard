package com.aeroguard.exception;

/**
 * Base custom checked exception for all domain and system failures in AeroGuard.
 */
public class AeroGuardException extends Exception {

    public AeroGuardException(String message) {
        super(message);
    }

    public AeroGuardException(String message, Throwable cause) {
        super(message, cause);
    }
}
