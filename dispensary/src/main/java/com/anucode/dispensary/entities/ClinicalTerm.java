package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A word suggested while typing clinical notes: a symptom or a disease, owned by one tenant.
 * Nothing references a term; saved notes hold plain text, so editing or deleting a term never changes them.
 */
@Entity
@Table(name = "clinical_term",
        uniqueConstraints = @UniqueConstraint(name = "uk_clinical_term_tenant_category_key",
                columnNames = {"tenant_id", "category", "term_key"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalTerm {

    public enum Category {
        SYMPTOM, DISEASE
    }

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 20)
    private Category category;

    /** The word as shown and inserted, trimmed. */
    @Column(name = "term", nullable = false, length = 255)
    private String term;

    /** Lower-cased term: uniqueness ignores case. */
    @Column(name = "term_key", nullable = false, length = 255)
    private String termKey;

    @Column(name = "created_by_id", columnDefinition = "BINARY(16)")
    private UUID createdById;

    /** Snapshot of the author's name; null for starter words. */
    @Column(name = "created_by_name", length = 255)
    private String createdByName;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_by_id", columnDefinition = "BINARY(16)")
    private UUID updatedById;

    @Column(name = "updated_by_name", length = 255)
    private String updatedByName;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public static String keyOf(String term) {
        return term == null ? null : term.trim().toLowerCase();
    }

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = LocalDateTime.now();
        termKey = keyOf(term);
    }

    @PreUpdate
    public void preUpdate() {
        termKey = keyOf(term);
    }
}
