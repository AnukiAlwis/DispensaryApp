package com.anucode.dispensary.exception;

import com.anucode.dispensary.dtos.VisitConsultationDto;
import lombok.Getter;

/** Thrown when a draft update carries a stale version; carries the current draft for the 409 body. */
@Getter
public class ConsultationVersionConflictException extends RuntimeException {

    private final VisitConsultationDto currentDraft;

    public ConsultationVersionConflictException(String message, VisitConsultationDto currentDraft) {
        super(message);
        this.currentDraft = currentDraft;
    }
}
