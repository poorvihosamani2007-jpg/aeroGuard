package com.aeroguard.service;

import com.aeroguard.dao.UserDAO;
import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.exception.AuthenticationException;
import com.aeroguard.model.PublicUser;
import com.aeroguard.model.User;
import com.aeroguard.util.PasswordUtil;
import com.aeroguard.util.SessionManager;

import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Handles authentication, password verification, and session lifecycle.
 */
public class AuthService {

    private final UserDAO userDAO;

    public AuthService(UserDAO userDAO) {
        this.userDAO = userDAO;
    }

    public User login(String username, String password) throws AeroGuardException {
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            throw new AuthenticationException("Username and password are required.");
        }
        Optional<User> opt = userDAO.findByUsername(username.trim());
        if (opt.isEmpty()) {
            throw new AuthenticationException("Invalid username or password.");
        }
        User user = opt.get();
        if (!user.isActive()) {
            throw new AuthenticationException("This user account has been deactivated.");
        }
        if (!PasswordUtil.verifyPassword(password, user.getPasswordHash())) {
            throw new AuthenticationException("Invalid username or password.");
        }
        SessionManager.setCurrentUser(user);
        return user;
    }

    public User loginAsPublicViewer() {
        User guest = new PublicUser(0L, "public", "", "Public Campus Viewer", true, LocalDateTime.now());
        SessionManager.setCurrentUser(guest);
        return guest;
    }

    public void logout() {
        SessionManager.clear();
    }
}
