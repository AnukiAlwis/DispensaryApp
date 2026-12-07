package com.anucode.dispensary.exception;

import com.anucode.dispensary.dtos.PatientResponseDto;
import lombok.Getter;

/** Thrown when a History Summary save carries a stale version; carries the current patient for the 409 body. */
@Getter
public class HistorySummaryConflictException extends RuntimeException {

    private final PatientResponseDto currentPatient;

    public HistorySummaryConflictException(String message, PatientResponseDto currentPatient) {
        super(message);
        this.currentPatient = currentPatient;
    }
}
