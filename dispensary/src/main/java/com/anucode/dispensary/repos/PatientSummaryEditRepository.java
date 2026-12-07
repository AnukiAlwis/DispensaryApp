package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.PatientSummaryEdit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

/** Audit rows are only ever inserted and read: nothing here updates or deletes them. */
@Repository
public interface PatientSummaryEditRepository extends JpaRepository<PatientSummaryEdit, UUID> {

    Page<PatientSummaryEdit> findByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(
            UUID tenantId, UUID patientId, PatientSummaryEdit.Field field, Pageable pageable);

    long countByTenantIdAndPatientIdAndField(UUID tenantId, UUID patientId, PatientSummaryEdit.Field field);

    Optional<PatientSummaryEdit> findFirstByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(
            UUID tenantId, UUID patientId, PatientSummaryEdit.Field field);
}
