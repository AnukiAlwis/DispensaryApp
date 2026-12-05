package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

/** One investigation (test) ordered during a consultation. Saved as a whole list per visit. */
@Entity
@Table(name = "visit_investigation")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VisitInvestigation {

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "visit_id", nullable = false)
    private Visit visit;

    @Column(name = "test", nullable = false, length = 255)
    private String test;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
    }
}
