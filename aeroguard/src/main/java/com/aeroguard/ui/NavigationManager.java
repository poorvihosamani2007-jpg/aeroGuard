package com.aeroguard.ui;

import com.aeroguard.model.User;
import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.controller.LoginController;
import com.aeroguard.ui.controller.MainLayoutController;
import com.aeroguard.ui.view.LoginView;
import com.aeroguard.ui.view.MainLayoutView;
import javafx.scene.Scene;
import javafx.stage.Stage;

import java.net.URL;

/**
 * Manages top-level Scene transitions between the Login screen and the Main Application Shell.
 */
public class NavigationManager {

    private final Stage primaryStage;
    private final ServiceContainer services;

    public NavigationManager(Stage primaryStage, ServiceContainer services) {
        this.primaryStage = primaryStage;
        this.services = services;
    }

    public void showLoginScreen() {
        String storageLabel = services.getRepositoryFactory().isDemoMode()
                ? "Persistent Local File Demo Mode (No MySQL required)"
                : "MySQL JDBC Connected (aeroguard_db)";
        LoginView loginView = new LoginView(storageLabel);
        new LoginController(loginView, services, this);
        Scene scene = new Scene(loginView.getRoot(), 1080, 680);
        applyStylesheet(scene);
        primaryStage.setScene(scene);
        primaryStage.centerOnScreen();
    }

    public void showMainShell(User user) {
        MainLayoutView shellView = new MainLayoutView();
        new MainLayoutController(shellView, services, this, user);
        Scene scene = new Scene(shellView.getRoot(), 1320, 820);
        applyStylesheet(scene);
        primaryStage.setScene(scene);
        primaryStage.centerOnScreen();
    }

    private void applyStylesheet(Scene scene) {
        URL cssUrl = getClass().getResource("/css/aeroguard.css");
        if (cssUrl != null) {
            scene.getStylesheets().add(cssUrl.toExternalForm());
        }
    }
}
