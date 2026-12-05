package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.VisitTreatment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface VisitTreatmentRepository extends JpaRepository<VisitTreatment, UUID> {
    List<VisitTreatment> findByVisitIdOrderBySortOrderAsc(UUID visitId);
}
