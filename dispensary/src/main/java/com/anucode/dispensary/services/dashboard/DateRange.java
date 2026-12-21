package com.anucode.dispensary.services.dashboard;

import java.time.LocalDateTime;

/** A span of clinic-local time from {@code from} (included) to {@code to} (not included). */
public record DateRange(LocalDateTime from, LocalDateTime to) {

    public DateRange {
        if (from == null || to == null || to.isBefore(from)) {
            throw new IllegalArgumentException("A range needs a start that is not after its end");
        }
    }

    public boolean contains(LocalDateTime time) {
        return time != null && !time.isBefore(from) && time.isBefore(to);
    }
}
