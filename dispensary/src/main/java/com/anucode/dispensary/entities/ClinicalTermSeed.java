package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Marks a tenant that has received the starter clinical-term lists. Its presence (not the number of
 * terms) decides whether to seed, so starter words a clinic deletes are never added back.
 */
@Entity
@Table(name = "clinical_term_seed",
        uniqueConstraints = @UniqueConstraint(name = "uk_clinical_term_seed_tenant", columnNames = "tenant_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalTermSeed {

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(name = "seeded_at", nullable = false)
    private LocalDateTime seededAt;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (seededAt == null) seededAt = LocalDateTime.now();
    }
}
