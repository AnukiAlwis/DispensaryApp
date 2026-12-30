package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.VisitInvestigation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface VisitInvestigationRepository extends JpaRepository<VisitInvestigation, UUID> {
    List<VisitInvestigation> findByVisitIdOrderBySortOrderAsc(UUID visitId);
}
