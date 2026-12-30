package com.anucode.dispensary.entities;


import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "patient")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Patient {

    /**
     * Allergy status is explicit so "no known allergies" and "not yet asked" can never be confused.
     * A null column (every patient created before this existed) is treated as NOT_ASKED.
     */
    public enum AllergyStatus {
        NOT_ASKED, NONE_KNOWN, HAS_ALLERGIES
    }

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(name = "first_name", nullable = false)
    private String firstName;

    @Column(name = "last_name", nullable = false)
    private String lastName;

    @Column(name = "dob")
    private LocalDate dob;

    @Column(name = "gender")
    private String gender;

    @Column(name = "contact")
    private String contact;

    @Column(name = "address")
    private String address;

    @Enumerated(EnumType.STRING)
    @Column(name = "allergy_status", length = 20)
    private AllergyStatus allergyStatus;

    /** One allergy per line; only kept while the status is HAS_ALLERGIES. */
    @Column(name = "allergies", columnDefinition = "TEXT")
    private String allergies;

    @Column(name = "social_summary", columnDefinition = "TEXT")
    private String socialSummary;

    @Column(name = "history_summary", columnDefinition = "TEXT")
    private String historySummary;

    /** Optimistic-concurrency counter for the History Summary (null = 0). */
    @Column(name = "history_summary_version")
    private Integer historySummaryVersion;

    /** When and by whom the Social Summary was last saved (it autosaves, so it has no edit log). */
    @Column(name = "summaries_updated_at")
    private LocalDateTime summariesUpdatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "summaries_updated_by")
    private User summariesUpdatedBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

    // getters and setters
}

