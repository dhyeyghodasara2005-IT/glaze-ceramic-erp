package com.ceramicerp.common;

import com.ceramicerp.common.exception.BusinessException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

/** The plants are in India: "now" and "today" are Indian time, whatever zone the server runs in. */
public final class PlantTime {

    public static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    /** 04 Nov 2026 */
    public static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    /** A year at most: the daily charts and the queries stay quick. */
    private static final int MAX_PERIOD_DAYS = 366;

    private PlantTime() {
    }

    public static LocalDateTime now() {
        return LocalDateTime.now(ZONE);
    }

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    /** How many days a report's period has, both ends included. Refuses one that is backwards or over a year. */
    public static long requirePeriod(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) {
            throw new BusinessException("The period starts after it ends");
        }
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        if (days > MAX_PERIOD_DAYS) {
            throw new BusinessException("Choose a period of at most a year");
        }
        return days;
    }
}
