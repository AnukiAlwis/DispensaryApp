package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Insert-only audit entry for a deliberate change to a patient's History Summary or allergies:
 * who changed what, and when. Rows are never updated or deleted, and there is no API to do so.
 */
@Entity
@Table(name = "patient_summary_edit")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientSummaryEdit {

    public enum Field {
        HISTORY_SUMMARY, ALLERGIES
    }

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_id", nullable = false)
    private Patient patient;

    @Enumerated(EnumType.STRING)
    @Column(name = "field", nullable = false, length = 30)
    private Field field;

    @Column(name = "previous_value", columnDefinition = "TEXT")
    private String previousValue;

    @Column(name = "new_value", columnDefinition = "TEXT")
    private String newValue;

    @Column(name = "edited_by_id", columnDefinition = "BINARY(16)")
    private UUID editedById;

    /** The editor's name as it was at the time, so renaming or deactivating a user never rewrites history. */
    @Column(name = "edited_by_name", length = 255)
    private String editedByName;

    @Column(name = "edited_at", nullable = false)
    private LocalDateTime editedAt;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (editedAt == null) editedAt = LocalDateTime.now();
    }
}
