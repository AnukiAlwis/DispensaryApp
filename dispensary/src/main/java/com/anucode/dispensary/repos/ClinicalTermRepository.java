package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.ClinicalTerm;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Repository
public interface ClinicalTermRepository extends JpaRepository<ClinicalTerm, UUID> {

    List<ClinicalTerm> findByTenantIdOrderByTermAsc(UUID tenantId);

    List<ClinicalTerm> findByTenantIdAndCategoryOrderByTermAsc(UUID tenantId, ClinicalTerm.Category category);

    Optional<ClinicalTerm> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndCategoryAndTermKey(UUID tenantId, ClinicalTerm.Category category, String termKey);

    @Query("select t.termKey from ClinicalTerm t where t.tenant.id = :tenantId and t.category = :category")
    Set<String> findTermKeys(@Param("tenantId") UUID tenantId, @Param("category") ClinicalTerm.Category category);
}
