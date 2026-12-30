package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

/** A drug the patient buys elsewhere. Never billed and never touches pharmacy stock. */
@Entity
@Table(name = "outside_prescription_item")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OutsidePrescriptionItem {

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "visit_id", nullable = false)
    private Visit visit;

    @Column(name = "drug", nullable = false, length = 255)
    private String drug;

    @Column(name = "dose", length = 255)
    private String dose;

    @Column(name = "frequency", length = 255)
    private String frequency;

    @Column(name = "days")
    private Integer days;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
    }
}
