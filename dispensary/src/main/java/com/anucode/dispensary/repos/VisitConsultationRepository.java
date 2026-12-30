package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.VisitConsultation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface VisitConsultationRepository extends JpaRepository<VisitConsultation, UUID> {

    Optional<VisitConsultation> findByTenantIdAndVisitId(UUID tenantId, UUID visitId);

    Optional<VisitConsultation> findByVisitId(UUID visitId);

    List<VisitConsultation> findByStatusAndAbandonedAtBefore(VisitConsultation.Status status, LocalDateTime cutoff);

    @Modifying
    @Query("DELETE FROM VisitConsultation c WHERE c.status = :status AND c.abandonedAt < :cutoff")
    int deleteByStatusAndAbandonedAtBefore(@Param("status") VisitConsultation.Status status,
                                           @Param("cutoff") LocalDateTime cutoff);
}
