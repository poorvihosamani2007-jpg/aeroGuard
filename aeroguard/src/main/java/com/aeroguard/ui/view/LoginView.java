package com.aeroguard.ui.view;

import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.Separator;
import javafx.scene.control.TextField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

/**
 * Split-pane Login View with role credential hints and instant Public Viewer option.
 */
public class LoginView {

    private final HBox root;
    private final TextField usernameField;
    private final PasswordField passwordField;
    private final Button loginButton;
    private final Button publicViewerButton;
    private final Label errorLabel;
    private final Label storageModeLabel;

    public LoginView(String storageModeText) {
        root = new HBox();
        root.getStyleClass().add("login-root");

        // Left Brand Panel
        VBox brandPane = new VBox(16);
        brandPane.getStyleClass().add("login-brand-pane");
        brandPane.setAlignment(Pos.CENTER_LEFT);
        brandPane.setPrefWidth(460);

        Label title = new Label("AeroGuard");
        title.getStyleClass().add("login-brand-title");

        Label subtitle = new Label("Air Quality Monitoring, Analytics & Pollution Alert System");
        subtitle.getStyleClass().add("login-brand-subtitle");
        subtitle.setWrapText(true);

        Separator sep = new Separator();
        sep.setOpacity(0.25);

        Label b1 = new Label("•  Real-time multi-station AQI monitoring & hotspot detection");
        Label b2 = new Label("•  CPCB 6-category AQI interpolation (Good to Severe)");
        Label b3 = new Label("•  Automated pollution alerts & health precautionary advisories");
        Label b4 = new Label("•  Multithreaded sensor simulator & historical CSV/TXT reporting");
        Label sdg = new Label("Aligned with UN SDG 11 • SDG 3 • SDG 13");
        for (Label l : new Label[]{b1, b2, b3, b4}) {
            l.getStyleClass().add("login-brand-bullet");
            l.setWrapText(true);
        }
        sdg.setStyle("-fx-text-fill: #6EE7B7; -fx-font-weight: bold; -fx-padding: 16 0 0 0;");

        storageModeLabel = new Label("Storage Mode: " + storageModeText);
        storageModeLabel.setStyle("-fx-text-fill: #FDE68A; -fx-font-size: 12px; -fx-font-weight: bold;");

        brandPane.getChildren().addAll(title, subtitle, sep, b1, b2, b3, b4, sdg, storageModeLabel);

        // Right Login Card
        VBox rightWrapper = new VBox();
        rightWrapper.setAlignment(Pos.CENTER);
        rightWrapper.setPadding(new Insets(40));
        HBox.setHgrow(rightWrapper, Priority.ALWAYS);

        VBox card = new VBox(14);
        card.getStyleClass().add("login-card");
        card.setMaxWidth(420);

        Label heading = new Label("Sign in to AeroGuard");
        heading.getStyleClass().add("login-heading");

        Label sub = new Label("Enter your Administrator or Monitoring Operator credentials.");
        sub.getStyleClass().add("muted-label");
        sub.setWrapText(true);

        Label userLbl = new Label("Username");
        userLbl.setStyle("-fx-font-weight: 600;");
        usernameField = new TextField();
        usernameField.setPromptText("e.g., admin or operator");

        Label passLbl = new Label("Password");
        passLbl.setStyle("-fx-font-weight: 600;");
        passwordField = new PasswordField();
        passwordField.setPromptText("Enter password");

        errorLabel = new Label();
        errorLabel.getStyleClass().add("error-label");
        errorLabel.setWrapText(true);
        errorLabel.setManaged(false);
        errorLabel.setVisible(false);

        loginButton = new Button("Sign In");
        loginButton.getStyleClass().add("btn-primary");
        loginButton.setMaxWidth(Double.MAX_VALUE);
        loginButton.setDefaultButton(true);

        publicViewerButton = new Button("Continue as Public Dashboard Viewer");
        publicViewerButton.getStyleClass().add("btn-secondary");
        publicViewerButton.setMaxWidth(Double.MAX_VALUE);

        VBox hintBox = new VBox(4);
        hintBox.getStyleClass().add("login-hint-box");
        Label hintTitle = new Label("Default Accounts (Demo & Seeded MySQL)");
        hintTitle.setStyle("-fx-font-weight: bold; -fx-text-fill: #166534; -fx-font-size: 12px;");
        Label hint1 = new Label("Administrator:  admin / admin123");
        Label hint2 = new Label("Operator:        operator / operator123");
        hint1.setStyle("-fx-text-fill: #14532D; -fx-font-size: 12px;");
        hint2.setStyle("-fx-text-fill: #14532D; -fx-font-size: 12px;");
        hintBox.getChildren().addAll(hintTitle, hint1, hint2);

        card.getChildren().addAll(
                heading, sub,
                userLbl, usernameField,
                passLbl, passwordField,
                errorLabel,
                loginButton,
                new Separator(),
                publicViewerButton,
                hintBox
        );

        rightWrapper.getChildren().add(card);
        root.getChildren().addAll(brandPane, rightWrapper);
    }

    public HBox getRoot() {
        return root;
    }

    public TextField getUsernameField() {
        return usernameField;
    }

    public PasswordField getPasswordField() {
        return passwordField;
    }

    public Button getLoginButton() {
        return loginButton;
    }

    public Button getPublicViewerButton() {
        return publicViewerButton;
    }

    public void showError(String message) {
        errorLabel.setText(message);
        errorLabel.setVisible(true);
        errorLabel.setManaged(true);
    }

    public void clearError() {
        errorLabel.setText("");
        errorLabel.setVisible(false);
        errorLabel.setManaged(false);
    }
}
