package com.aeroguard.util;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.PollutantType;

import java.time.LocalDate;

/**
 * Reusable validation helpers for user input parsing and domain range checks.
 */
public final class ValidationUtil {

    private ValidationUtil() {
    }

    public static double parseRequiredDouble(String input, String fieldName) throws InvalidReadingException {
        if (input == null || input.isBlank()) {
            throw new InvalidReadingException(fieldName + " is required.");
        }
        try {
            double value = Double.parseDouble(input.trim());
            if (Double.isNaN(value) || Double.isInfinite(value)) {
                throw new InvalidReadingException(fieldName + " must be a finite number.");
            }
            return value;
        } catch (NumberFormatException e) {
            throw new InvalidReadingException(fieldName + " must be a valid decimal number.");
        }
    }

    public static int parsePositiveInt(String input, String fieldName, int min, int max)
            throws InvalidReadingException {
        if (input == null || input.isBlank()) {
            throw new InvalidReadingException(fieldName + " is required.");
        }
        try {
            int value = Integer.parseInt(input.trim());
            if (value < min || value > max) {
                throw new InvalidReadingException(fieldName + " must be between " + min + " and " + max + ".");
            }
            return value;
        } catch (NumberFormatException e) {
            throw new InvalidReadingException(fieldName + " must be a valid whole number.");
        }
    }

    public static void validatePollutantConcentration(PollutantType type, double value)
            throws InvalidReadingException {
        if (value < 0.0) {
            throw new InvalidReadingException(type.getDisplayName() + " cannot be negative.");
        }
        if (value > type.getMaxValidConcentration()) {
            throw new InvalidReadingException(type.getDisplayName() + " cannot exceed "
                    + type.getMaxValidConcentration() + " " + type.getUnit() + ".");
        }
    }

    public static void validateMeteorology(double temperature, double humidity)
            throws InvalidReadingException {
        if (temperature < -50.0 || temperature > 70.0) {
            throw new InvalidReadingException("Temperature must be between -50 C and 70 C.");
        }
        if (humidity < 0.0 || humidity > 100.0) {
            throw new InvalidReadingException("Humidity must be between 0% and 100%.");
        }
    }

    public static void validateDateRange(LocalDate from, LocalDate to) throws InvalidReadingException {
        if (from != null && to != null && from.isAfter(to)) {
            throw new InvalidReadingException("Start date cannot be after end date.");
        }
    }

    public static String requireNonBlank(String value, String fieldName) throws InvalidReadingException {
        if (value == null || value.isBlank()) {
            throw new InvalidReadingException(fieldName + " cannot be empty.");
        }
        return value.trim();
    }
}
