package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.Visit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface VisitRepository extends JpaRepository<Visit, UUID> {

    List<Visit> findByTenantId(UUID tenantId);

    java.util.Optional<Visit> findByQueueEntryId(UUID queueEntryId);

    List<Visit> findByTenantIdAndPatientIdOrderByVisitTimeDesc(UUID tenantId, UUID patientId);

    /** Completed visits for the visit history (page sort decides the order). */
    org.springframework.data.domain.Page<Visit> findByTenantIdAndPatientIdAndStatus(
            UUID tenantId, UUID patientId, Visit.Status status, org.springframework.data.domain.Pageable pageable);

    long countByTenantIdAndPatientIdAndStatus(UUID tenantId, UUID patientId, Visit.Status status);

    java.util.Optional<Visit> findFirstByTenantIdAndPatientIdAndStatusOrderByVisitTimeDesc(
            UUID tenantId, UUID patientId, Visit.Status status);
}

