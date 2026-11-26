package com.aeroguard.exception;

/**
 * Thrown when a user attempts an action outside their role permissions.
 */
public class UnauthorizedActionException extends AeroGuardException {

    public UnauthorizedActionException(String message) {
        super(message);
    }
}
