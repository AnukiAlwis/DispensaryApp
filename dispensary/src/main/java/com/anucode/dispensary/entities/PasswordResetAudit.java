package com.anucode.dispensary.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Insert-only record of an admin resetting a user's password: who reset whose password, and when.
 * The latest row is shown to the user on the Change password page.
 */
@Entity
@Table(name = "password_reset_audit")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PasswordResetAudit {

    @Id
    @Column(name = "id", columnDefinition = "BINARY(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "reset_by_id", columnDefinition = "BINARY(16)")
    private UUID resetById;

    /** The admin's name as it was at the time, so renaming a user never rewrites history. */
    @Column(name = "reset_by_name", length = 255)
    private String resetByName;

    @Column(name = "reset_at", nullable = false)
    private LocalDateTime resetAt;

    @PrePersist
    public void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (resetAt == null) resetAt = LocalDateTime.now();
    }
}
