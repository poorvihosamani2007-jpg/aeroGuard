package com.aeroguard.exception;

/**
 * Thrown when user login credentials are invalid or an account is inactive.
 */
public class AuthenticationException extends AeroGuardException {

    public AuthenticationException(String message) {
        super(message);
    }
}
