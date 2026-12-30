package com.anucode.dispensary.services.dashboard;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.TemporalAdjusters;
import java.util.Locale;

/**
 * The periods the dashboards offer. Weeks start on Monday. Today, This week and This month run up to
 * now and are compared with the same elapsed part of the period before (This month on the 15th at
 * 11:00 is compared with the 1st 00:00 to the 15th 11:00 of last month). Last month is compared with
 * the whole month before it.
 */
public enum DashboardPeriod {
    TODAY, THIS_WEEK, THIS_MONTH, LAST_MONTH;

    /** Accepts "TODAY", "this-month", "this_week" and the like; an empty value means Today. */
    public static DashboardPeriod parse(String value) {
        if (value == null || value.isBlank()) {
            return TODAY;
        }
        try {
            return valueOf(value.trim().replace('-', '_').toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException(
                    "Unknown period '" + value + "'. Use today, this-week, this-month or last-month.");
        }
    }

    public PeriodRanges resolve(LocalDateTime now) {
        LocalDate today = now.toLocalDate();
        return switch (this) {
            case TODAY -> {
                LocalDateTime start = today.atStartOfDay();
                yield new PeriodRanges(this,
                        new DateRange(start, now),
                        new DateRange(start.minusDays(1), now.minusDays(1)),
                        true);
            }
            case THIS_WEEK -> {
                LocalDateTime monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).atStartOfDay();
                yield new PeriodRanges(this,
                        new DateRange(monday, now),
                        new DateRange(monday.minusWeeks(1), now.minusWeeks(1)),
                        true);
            }
            case THIS_MONTH -> {
                LocalDateTime firstOfMonth = today.withDayOfMonth(1).atStartOfDay();
                LocalDateTime firstOfLastMonth = firstOfMonth.minusMonths(1);
                yield new PeriodRanges(this,
                        new DateRange(firstOfMonth, now),
                        new DateRange(firstOfLastMonth, sameMomentLastMonth(now, firstOfMonth)),
                        true);
            }
            case LAST_MONTH -> {
                LocalDateTime firstOfMonth = today.withDayOfMonth(1).atStartOfDay();
                LocalDateTime firstOfLastMonth = firstOfMonth.minusMonths(1);
                yield new PeriodRanges(this,
                        new DateRange(firstOfLastMonth, firstOfMonth),
                        new DateRange(firstOfLastMonth.minusMonths(1), firstOfLastMonth),
                        false);
            }
        };
    }

    /**
     * The same day and time last month. When last month is too short to have this day (the 30th
     * compared with February), the whole of last month is used.
     */
    private static LocalDateTime sameMomentLastMonth(LocalDateTime now, LocalDateTime firstOfMonth) {
        int lastMonthLength = YearMonth.from(firstOfMonth.minusMonths(1)).lengthOfMonth();
        if (now.getDayOfMonth() > lastMonthLength) {
            return firstOfMonth;
        }
        return now.minusMonths(1);
    }
}
