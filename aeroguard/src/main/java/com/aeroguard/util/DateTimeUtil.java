package com.aeroguard.util;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Centralized Java Date & Time API helpers for display, CSV export, and storage serialization.
 */
public final class DateTimeUtil {

    public static final DateTimeFormatter DISPLAY_DATE_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    public static final DateTimeFormatter SHORT_DATE_TIME = DateTimeFormatter.ofPattern("dd MMM HH:mm");
    public static final DateTimeFormatter DISPLAY_DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    public static final DateTimeFormatter ISO_STORAGE = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    private DateTimeUtil() {
    }

    public static String formatDisplay(LocalDateTime dateTime) {
        return dateTime == null ? "-" : dateTime.format(DISPLAY_DATE_TIME);
    }

    public static String formatShort(LocalDateTime dateTime) {
        return dateTime == null ? "-" : dateTime.format(SHORT_DATE_TIME);
    }

    public static String formatDate(LocalDate date) {
        return date == null ? "-" : date.format(DISPLAY_DATE);
    }

    public static String formatIso(LocalDateTime dateTime) {
        return dateTime == null ? "" : dateTime.format(ISO_STORAGE);
    }

    public static LocalDateTime parseIso(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        return LocalDateTime.parse(text.trim(), ISO_STORAGE);
    }
}
