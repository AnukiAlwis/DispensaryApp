package com.anucode.dispensary.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * The clock the dashboards use to decide what "today" and "now" are. Times in the database are
 * written in the server's zone, so that is the default. Set {@code app.timezone} (for example
 * Asia/Colombo) only if the server runs in a different zone from the clinic.
 */
@Configuration
public class DashboardClockConfig {

    @Bean
    public Clock dashboardClock(@Value("${app.timezone:}") String timezone) {
        if (timezone == null || timezone.isBlank()) {
            return Clock.systemDefaultZone();
        }
        return Clock.system(ZoneId.of(timezone.trim()));
    }
}
