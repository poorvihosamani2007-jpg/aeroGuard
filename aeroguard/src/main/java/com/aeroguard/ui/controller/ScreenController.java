package com.aeroguard.ui.controller;

import javafx.scene.Node;

/**
 * Common contract for content-screen controllers embedded inside the MainLayout shell.
 */
public interface ScreenController {

    Node getViewNode();

    void refresh();
}
