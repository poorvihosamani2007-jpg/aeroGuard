package com.aeroguard.ui.view;

import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.Separator;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Persistent application shell containing role-aware sidebar navigation,
 * top header bar (storage mode, simulator indicator, user info, logout), and center viewport.
 */
public class MainLayoutView {

    private final BorderPane root;
    private final VBox navContainer;
    private final Map<String, Button> navButtons = new LinkedHashMap<>();
    private final Label pageTitleLabel;
    private final Label storageBadge;
    private final Label simulatorBadge;
    private final Label userInfoLabel;
    private final Label roleBadge;
    private final Button logoutButton;
    private final StackPane contentPane;

    public MainLayoutView() {
        root = new BorderPane();

        // Sidebar
        VBox sidebar = new VBox(8);
        sidebar.getStyleClass().add("sidebar");

        Label logo = new Label("AeroGuard");
        logo.getStyleClass().add("sidebar-logo");
        Label logoSub = new Label("Air Quality Intelligence");
        logoSub.getStyleClass().add("sidebar-sub");
        VBox brandHeader = new VBox(2, logo, logoSub);
        brandHeader.setPadding(new Insets(4, 8, 12, 8));

        Separator sep = new Separator();
        sep.setOpacity(0.18);

        navContainer = new VBox(4);
        VBox.setVgrow(navContainer, Priority.ALWAYS);

        registerNavButton("DASHBOARD", "Dashboard");
        registerNavButton("STATIONS", "Monitoring Stations");
        registerNavButton("SENSORS", "Sensors");
        registerNavButton("READINGS", "Pollution Readings");
        registerNavButton("ALERTS", "Alerts & Advisories");
        registerNavButton("ANALYTICS", "Historical Analytics");
        registerNavButton("HOTSPOTS", "Pollution Hotspots");
        registerNavButton("SIMULATION", "Sensor Simulator");
        registerNavButton("REPORTS", "Reports & CSV Export");
        registerNavButton("SETTINGS", "Settings & Database");

        Label footerSdg = new Label("UN SDG 11 • SDG 3 • SDG 13");
        footerSdg.setStyle("-fx-text-fill: #64748B; -fx-font-size: 11px; -fx-padding: 8;");

        sidebar.getChildren().addAll(brandHeader, sep, navContainer, footerSdg);
        root.setLeft(sidebar);

        // Header + Content Center
        BorderPane rightPane = new BorderPane();

        HBox topHeader = new HBox(12);
        topHeader.getStyleClass().add("top-header");
        topHeader.setAlignment(Pos.CENTER_LEFT);

        pageTitleLabel = new Label("Dashboard");
        pageTitleLabel.getStyleClass().add("page-title");

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        storageBadge = new Label("DEMO MODE");
        storageBadge.getStyleClass().addAll("badge", "badge-mode-demo");

        simulatorBadge = new Label("Simulator: Idle");
        simulatorBadge.getStyleClass().addAll("badge", "badge-sim-idle");

        userInfoLabel = new Label();
        userInfoLabel.setStyle("-fx-font-weight: 600; -fx-text-fill: #1E293B;");

        roleBadge = new Label();
        roleBadge.getStyleClass().addAll("badge", "badge-role");

        logoutButton = new Button("Logout");
        logoutButton.getStyleClass().add("btn-secondary");

        topHeader.getChildren().addAll(
                pageTitleLabel, spacer, storageBadge, simulatorBadge, userInfoLabel, roleBadge, logoutButton
        );

        contentPane = new StackPane();
        contentPane.setPadding(new Insets(18, 22, 18, 22));

        rightPane.setTop(topHeader);
        rightPane.setCenter(contentPane);
        root.setCenter(rightPane);
    }

    private void registerNavButton(String key, String label) {
        Button btn = new Button(label);
        btn.getStyleClass().add("nav-button");
        navButtons.put(key, btn);
        navContainer.getChildren().add(btn);
    }

    public BorderPane getRoot() {
        return root;
    }

    public Map<String, Button> getNavButtons() {
        return navButtons;
    }

    public void setActiveNav(String key, String title) {
        pageTitleLabel.setText(title);
        for (Map.Entry<String, Button> entry : navButtons.entrySet()) {
            entry.getValue().getStyleClass().remove("nav-button-active");
            if (entry.getKey().equals(key)) {
                entry.getValue().getStyleClass().add("nav-button-active");
            }
        }
    }

    public void setContent(Node node) {
        contentPane.getChildren().setAll(node);
    }

    public void setUserHeader(String fullName, String roleLabel) {
        userInfoLabel.setText(fullName);
        roleBadge.setText(roleLabel);
    }

    public void setStorageModeBadge(boolean demoMode) {
        storageBadge.getStyleClass().removeAll("badge-mode-demo", "badge-mode-mysql");
        if (demoMode) {
            storageBadge.setText("DEMO MODE (Local Files)");
            storageBadge.getStyleClass().add("badge-mode-demo");
        } else {
            storageBadge.setText("MYSQL CONNECTED");
            storageBadge.getStyleClass().add("badge-mode-mysql");
        }
    }

    public void setSimulatorStatus(boolean running, String scenarioLabel) {
        simulatorBadge.getStyleClass().removeAll("badge-sim-running", "badge-sim-idle");
        if (running) {
            simulatorBadge.setText("Simulator: LIVE (" + scenarioLabel + ")");
            simulatorBadge.getStyleClass().add("badge-sim-running");
        } else {
            simulatorBadge.setText("Simulator: Idle");
            simulatorBadge.getStyleClass().add("badge-sim-idle");
        }
    }

    public Button getLogoutButton() {
        return logoutButton;
    }
}
