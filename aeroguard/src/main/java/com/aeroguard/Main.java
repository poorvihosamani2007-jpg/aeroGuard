package com.aeroguard;

/**
 * Standard Main entry point for AeroGuard desktop application.
 * Delegates to AeroGuardApp so both `Main` and `Launcher` work cleanly from IDEs and Maven.
 */
public final class Main {

    private Main() {
    }

    public static void main(String[] args) {
        AeroGuardApp.main(args);
    }
}
