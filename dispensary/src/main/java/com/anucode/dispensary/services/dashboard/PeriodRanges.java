package com.anucode.dispensary.services.dashboard;

/**
 * The dates a dashboard figure covers and the dates it is compared with. Every dashboard response
 * echoes these so the screen labels ("Mon 15 – Sun 21 Dec", "vs 1–15 Nov") always match what was
 * calculated.
 *
 * @param runsToNow true for Today, This week and This month, which end at the current time and are
 *                  compared with the same elapsed part of the previous period
 */
public record PeriodRanges(DashboardPeriod period, DateRange current, DateRange previous, boolean runsToNow) {
}
