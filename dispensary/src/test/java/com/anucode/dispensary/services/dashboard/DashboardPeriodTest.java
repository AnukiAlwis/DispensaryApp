package com.anucode.dispensary.services.dashboard;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class DashboardPeriodTest {

    private static LocalDateTime at(int year, int month, int day, int hour, int minute) {
        return LocalDateTime.of(year, month, day, hour, minute);
    }

    private static void assertRange(DateRange range, LocalDateTime from, LocalDateTime to) {
        assertEquals(from, range.from(), "from");
        assertEquals(to, range.to(), "to");
    }

    @Test
    void todayIsComparedWithYesterdayUpToTheSameTime() {
        PeriodRanges r = DashboardPeriod.TODAY.resolve(at(2026, 12, 21, 11, 0));

        assertRange(r.current(), at(2026, 12, 21, 0, 0), at(2026, 12, 21, 11, 0));
        assertRange(r.previous(), at(2026, 12, 20, 0, 0), at(2026, 12, 20, 11, 0));
        assertTrue(r.runsToNow());
    }

    @Test
    void weeksStartOnMonday() {
        // 21 Dec 2025 is a Sunday: the week is Mon 15 to Sun 21 Dec
        PeriodRanges sunday = DashboardPeriod.THIS_WEEK.resolve(at(2025, 12, 21, 18, 30));
        assertRange(sunday.current(), at(2025, 12, 15, 0, 0), at(2025, 12, 21, 18, 30));
        assertRange(sunday.previous(), at(2025, 12, 8, 0, 0), at(2025, 12, 14, 18, 30));

        // 21 Dec 2026 is a Monday: the week has only just started
        PeriodRanges monday = DashboardPeriod.THIS_WEEK.resolve(at(2026, 12, 21, 11, 0));
        assertRange(monday.current(), at(2026, 12, 21, 0, 0), at(2026, 12, 21, 11, 0));
        assertRange(monday.previous(), at(2026, 12, 14, 0, 0), at(2026, 12, 14, 11, 0));
    }

    @Test
    void thisMonthIsComparedWithTheSameDaysOfLastMonthNotTheWholeMonth() {
        PeriodRanges r = DashboardPeriod.THIS_MONTH.resolve(at(2027, 3, 15, 11, 0));

        assertRange(r.current(), at(2027, 3, 1, 0, 0), at(2027, 3, 15, 11, 0));
        assertRange(r.previous(), at(2027, 2, 1, 0, 0), at(2027, 2, 15, 11, 0));
    }

    @Test
    void whenLastMonthIsShorterTheWholeOfLastMonthIsUsed() {
        // February 2027 has 28 days
        assertRange(DashboardPeriod.THIS_MONTH.resolve(at(2027, 3, 31, 11, 0)).previous(),
                at(2027, 2, 1, 0, 0), at(2027, 3, 1, 0, 0));
        assertRange(DashboardPeriod.THIS_MONTH.resolve(at(2027, 3, 29, 11, 0)).previous(),
                at(2027, 2, 1, 0, 0), at(2027, 3, 1, 0, 0));
        assertRange(DashboardPeriod.THIS_MONTH.resolve(at(2027, 3, 28, 11, 0)).previous(),
                at(2027, 2, 1, 0, 0), at(2027, 2, 28, 11, 0));
        // 2028 is a leap year: 29 Feb exists
        assertRange(DashboardPeriod.THIS_MONTH.resolve(at(2028, 3, 29, 11, 0)).previous(),
                at(2028, 2, 1, 0, 0), at(2028, 2, 29, 11, 0));
        // 31 Dec against 30 November
        assertRange(DashboardPeriod.THIS_MONTH.resolve(at(2026, 12, 31, 9, 0)).previous(),
                at(2026, 11, 1, 0, 0), at(2026, 12, 1, 0, 0));
    }

    @Test
    void lastMonthIsAWholeMonthComparedWithTheWholeMonthBefore() {
        PeriodRanges march = DashboardPeriod.LAST_MONTH.resolve(at(2027, 3, 15, 11, 0));
        assertRange(march.current(), at(2027, 2, 1, 0, 0), at(2027, 3, 1, 0, 0));
        assertRange(march.previous(), at(2027, 1, 1, 0, 0), at(2027, 2, 1, 0, 0));
        assertFalse(march.runsToNow());

        PeriodRanges january = DashboardPeriod.LAST_MONTH.resolve(at(2027, 1, 5, 8, 0));
        assertRange(january.current(), at(2026, 12, 1, 0, 0), at(2027, 1, 1, 0, 0));
        assertRange(january.previous(), at(2026, 11, 1, 0, 0), at(2026, 12, 1, 0, 0));
    }

    @Test
    void atMidnightOnTheFirstThePeriodIsEmptyButValid() {
        PeriodRanges r = DashboardPeriod.THIS_MONTH.resolve(at(2027, 3, 1, 0, 0));
        assertRange(r.current(), at(2027, 3, 1, 0, 0), at(2027, 3, 1, 0, 0));
        assertRange(r.previous(), at(2027, 2, 1, 0, 0), at(2027, 2, 1, 0, 0));
    }

    @Test
    void rangesIncludeTheStartButNotTheEnd() {
        DateRange today = DashboardPeriod.TODAY.resolve(at(2026, 12, 21, 11, 0)).current();
        assertTrue(today.contains(at(2026, 12, 21, 0, 0)));
        assertTrue(today.contains(at(2026, 12, 21, 10, 59)));
        assertFalse(today.contains(at(2026, 12, 21, 11, 0)));
        assertFalse(today.contains(at(2026, 12, 20, 23, 59)));
        assertFalse(today.contains(null));
    }

    @Test
    void periodNamesAreReadFromTheAddressBar() {
        assertEquals(DashboardPeriod.THIS_MONTH, DashboardPeriod.parse("this-month"));
        assertEquals(DashboardPeriod.LAST_MONTH, DashboardPeriod.parse("LAST_MONTH"));
        assertEquals(DashboardPeriod.THIS_WEEK, DashboardPeriod.parse(" this_week "));
        assertEquals(DashboardPeriod.TODAY, DashboardPeriod.parse(null));
        assertEquals(DashboardPeriod.TODAY, DashboardPeriod.parse(""));
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () -> DashboardPeriod.parse("forever"));
        assertTrue(e.getMessage().contains("this-week"));
    }
}
