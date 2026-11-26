package com.aeroguard.util;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.PollutantType;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ValidationUtilTest {

    @Test
    void testPollutantValidationBounds() {
        assertDoesNotThrow(() -> ValidationUtil.validatePollutantConcentration(PollutantType.PM2_5, 85.5));
        assertThrows(InvalidReadingException.class,
                () -> ValidationUtil.validatePollutantConcentration(PollutantType.PM2_5, -1.0));
        assertThrows(InvalidReadingException.class,
                () -> ValidationUtil.validatePollutantConcentration(PollutantType.CO, 250.0));
    }

    @Test
    void testMeteorologyBounds() {
        assertDoesNotThrow(() -> ValidationUtil.validateMeteorology(28.5, 62.0));
        assertThrows(InvalidReadingException.class, () -> ValidationUtil.validateMeteorology(85.0, 50.0));
        assertThrows(InvalidReadingException.class, () -> ValidationUtil.validateMeteorology(25.0, 120.0));
    }

    @Test
    void testDateRangeValidation() {
        LocalDate today = LocalDate.now();
        assertDoesNotThrow(() -> ValidationUtil.validateDateRange(today.minusDays(5), today));
        assertThrows(InvalidReadingException.class,
                () -> ValidationUtil.validateDateRange(today, today.minusDays(1)));
    }

    @Test
    void testPasswordHashingAndVerification() {
        String hashed = PasswordUtil.hashPassword("secretPass!9");
        assertTrue(PasswordUtil.verifyPassword("secretPass!9", hashed));
        assertFalse(PasswordUtil.verifyPassword("wrongPass", hashed));
    }

    @Test
    void testNumberParsing() throws Exception {
        assertEquals(42.5, ValidationUtil.parseRequiredDouble(" 42.5 ", "PM2.5"));
        assertThrows(InvalidReadingException.class, () -> ValidationUtil.parseRequiredDouble("abc", "PM2.5"));
    }
}
