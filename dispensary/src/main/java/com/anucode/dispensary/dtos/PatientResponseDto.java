package com.anucode.dispensary.dtos;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
public class PatientResponseDto {

    private UUID id;
    private String firstName;
    private String lastName;
    private LocalDate dob;
    private String age;
    private String gender;
    private String contact;
    private String address;

    // Allergies are always included (the patient list and form need them).
    private String allergyStatus;
    private String allergies;

    // The fields below are filled for a single-patient read and the summaries update only,
    // not for list/search results.
    private String socialSummary;
    private LocalDateTime summariesUpdatedAt;
    private String summariesUpdatedByName;
    private String historySummary;
    private Integer historySummaryVersion;
    private String historyEditedByName;
    private LocalDateTime historyEditedAt;
    private Long historyEditCount;
    private Long visitsCount;
    private LocalDateTime lastVisitAt;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private UUID createdById;
}
