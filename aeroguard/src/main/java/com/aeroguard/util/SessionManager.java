package com.aeroguard.util;

import com.aeroguard.model.User;

/**
 * Holds the authenticated user session across JavaFX controllers.
 */
public final class SessionManager {

    private static volatile User currentUser;

    private SessionManager() {
    }

    public static void setCurrentUser(User user) {
        currentUser = user;
    }

    public static User getCurrentUser() {
        return currentUser;
    }

    public static boolean isLoggedIn() {
        return currentUser != null;
    }

    public static void clear() {
        currentUser = null;
    }
}
