package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * In-progress (draft) consultation record, one per visit. Later changes add
 * more sections as child tables keyed by visit.
 */
@Entity
@Table(name = "visit_consultation")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VisitConsultation {

    public enum Status {
        ACTIVE, COMPLETED, ABANDONED
    }

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "visit_id", nullable = false, unique = true)
    private Visit visit;

    /** Interim free-text notes used until the structured diagnosis tabs replace the single notes box. */
    @Column(name = "clinical_notes", columnDefinition = "TEXT")
    private String clinicalNotes;

    @Column(name = "presenting_complaint", columnDefinition = "TEXT")
    private String presentingComplaint;

    @Column(name = "examination_findings", columnDefinition = "TEXT")
    private String examinationFindings;

    @Column(name = "working_diagnosis", columnDefinition = "TEXT")
    private String workingDiagnosis;

    @Column(name = "advice_to_patient", columnDefinition = "TEXT")
    private String adviceToPatient;

    @Column(name = "doctor_discount_pct")
    private Integer doctorDiscountPct;

    @Column(name = "pharmacy_discount_pct")
    private Integer pharmacyDiscountPct;

    @Column(name = "treatment_discount_pct")
    private Integer treatmentDiscountPct;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private Status status;

    @Column(name = "abandoned_at")
    private LocalDateTime abandonedAt;

    @Version
    @Column(name = "version")
    private Long version;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by")
    private User updatedBy;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (status == null) status = Status.ACTIVE;
        if (updatedAt == null) updatedAt = LocalDateTime.now();
    }
}
