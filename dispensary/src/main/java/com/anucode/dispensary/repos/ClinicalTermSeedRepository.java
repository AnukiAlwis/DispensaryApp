package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.ClinicalTermSeed;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface ClinicalTermSeedRepository extends JpaRepository<ClinicalTermSeed, UUID> {
    boolean existsByTenantId(UUID tenantId);
}
