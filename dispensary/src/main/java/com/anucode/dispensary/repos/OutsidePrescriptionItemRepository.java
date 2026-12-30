package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.OutsidePrescriptionItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OutsidePrescriptionItemRepository extends JpaRepository<OutsidePrescriptionItem, UUID> {
    List<OutsidePrescriptionItem> findByVisitIdOrderBySortOrderAsc(UUID visitId);
}
