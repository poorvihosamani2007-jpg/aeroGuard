package com.aeroguard;

/**
 * Non-Application launcher entry point so IDEs can run AeroGuard directly without
 * requiring extra JavaFX module-path VM arguments.
 */
public final class Launcher {

    private Launcher() {
    }

    public static void main(String[] args) {
        AeroGuardApp.main(args);
    }
}
