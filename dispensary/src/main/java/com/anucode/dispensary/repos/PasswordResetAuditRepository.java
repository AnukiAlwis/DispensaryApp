package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.PasswordResetAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

/** Reset records are only ever inserted and read. */
@Repository
public interface PasswordResetAuditRepository extends JpaRepository<PasswordResetAudit, UUID> {

    Optional<PasswordResetAudit> findFirstByUserIdOrderByResetAtDesc(UUID userId);
}
