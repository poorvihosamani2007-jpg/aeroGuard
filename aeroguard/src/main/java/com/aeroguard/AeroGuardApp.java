package com.aeroguard;

import com.aeroguard.service.ServiceContainer;
import com.aeroguard.ui.AlertDialogUtil;
import com.aeroguard.ui.NavigationManager;
import javafx.application.Application;
import javafx.stage.Stage;

/**
 * Main JavaFX Application class bootstrapping AeroGuard services and navigation.
 */
public class AeroGuardApp extends Application {

    private ServiceContainer services;

    @Override
    public void start(Stage primaryStage) {
        try {
            this.services = new ServiceContainer();
            NavigationManager navigationManager = new NavigationManager(primaryStage, services);
            primaryStage.setTitle("AeroGuard — Air Quality Monitoring, Analytics & Pollution Alert System");
            primaryStage.setMinWidth(1120);
            primaryStage.setMinHeight(720);
            navigationManager.showLoginScreen();
            primaryStage.show();
        } catch (Exception e) {
            AlertDialogUtil.showError("Startup Error",
                    "AeroGuard could not initialize storage or services: " + e.getMessage());
        }
    }

    @Override
    public void stop() {
        if (services != null) {
            services.shutdown();
        }
    }

    public static void main(String[] args) {
        launch(args);
    }
}
