package com.aeroguard.ui.controller;

import com.aeroguard.exception.AeroGuardException;
import com.aeroguard.model.User;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.NavigationManager;
import com.aeroguard.ui.view.LoginView;

public class LoginController {

    private final LoginView view;
    private final ServiceContainer services;
    private final NavigationManager navigationManager;

    public LoginController(LoginView view, ServiceContainer services, NavigationManager navigationManager) {
        this.view = view;
        this.services = services;
        this.navigationManager = navigationManager;
        wireEvents();
    }

    private void wireEvents() {
        view.getLoginButton().setOnAction(e -> handleLogin());
        view.getPublicViewerButton().setOnAction(e -> handlePublicLogin());
    }

    private void handleLogin() {
        view.clearError();
        String username = view.getUsernameField().getText();
        String password = view.getPasswordField().getText();
        try {
            User user = services.getAuthService().login(username, password);
            navigationManager.showMainShell(user);
        } catch (AeroGuardException ex) {
            view.showError(ex.getMessage());
        }
    }

    private void handlePublicLogin() {
        view.clearError();
        User guest = services.getAuthService().loginAsPublicViewer();
        navigationManager.showMainShell(guest);
    }
}
