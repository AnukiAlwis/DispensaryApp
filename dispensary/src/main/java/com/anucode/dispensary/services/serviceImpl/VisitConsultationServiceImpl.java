package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.BillDiscountUpdateDto;
import com.anucode.dispensary.dtos.BillResponseDto;
import com.anucode.dispensary.dtos.VisitConsultationDto;
import com.anucode.dispensary.dtos.VisitConsultationUpdateDto;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitConsultation;
import com.anucode.dispensary.entities.VisitNote;
import com.anucode.dispensary.exception.ConsultationVersionConflictException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.UserNotFoundException;
import com.anucode.dispensary.exception.VisitNotFoundException;
import com.anucode.dispensary.repos.PrescriptionRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.repos.VisitConsultationRepository;
import com.anucode.dispensary.repos.VisitNoteRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.services.BillService;
import com.anucode.dispensary.services.VisitConsultationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class VisitConsultationServiceImpl implements VisitConsultationService {

    private final VisitConsultationRepository consultationRepository;
    private final VisitRepository visitRepository;
    private final UserRepository userRepository;
    private final VisitNoteRepository visitNoteRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final BillService billService;

    public VisitConsultationServiceImpl(VisitConsultationRepository consultationRepository,
                                        VisitRepository visitRepository,
                                        UserRepository userRepository,
                                        VisitNoteRepository visitNoteRepository,
                                        PrescriptionRepository prescriptionRepository,
                                        BillService billService) {
        this.consultationRepository = consultationRepository;
        this.visitRepository = visitRepository;
        this.userRepository = userRepository;
        this.visitNoteRepository = visitNoteRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.billService = billService;
    }

    @Override
    @Transactional(readOnly = true)
    public VisitConsultationDto get(UUID tenantId, UUID visitId) {
        loadVisit(tenantId, visitId);
        return consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)
                .map(this::toDto)
                .orElseGet(() -> emptyDraft(visitId));
    }

    @Override
    public VisitConsultationDto update(UUID tenantId, UUID currentUserId, UUID visitId, VisitConsultationUpdateDto dto) {
        Visit visit = loadVisit(tenantId, visitId);

        if (visit.getStatus() != Visit.Status.OPEN) {
            throw new InvalidRequestException("Cannot update consultation for a " + visit.getStatus() + " visit");
        }

        VisitConsultation draft = consultationRepository.findByTenantIdAndVisitId(tenantId, visitId).orElse(null);

        // Client-facing version: 0 = nothing saved yet, then 1, 2, ... (JPA row version + 1),
        // so an empty draft and a freshly created one can never be confused.
        long storedVersion = draft == null ? 0L : draft.getVersion() + 1;
        if (dto.getVersion() == null || dto.getVersion() != storedVersion) {
            VisitConsultationDto current = draft == null ? emptyDraft(visitId) : toDto(draft);
            throw new ConsultationVersionConflictException(
                    "Consultation was changed elsewhere. Reloaded the latest saved version.", current);
        }

        if (draft != null && draft.getStatus() != VisitConsultation.Status.ACTIVE) {
            throw new InvalidRequestException("Consultation draft is " + draft.getStatus() + " and read-only");
        }

        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("Current user not found"));

        if (draft == null) {
            draft = VisitConsultation.builder()
                    .tenant(visit.getTenant())
                    .visit(visit)
                    .status(VisitConsultation.Status.ACTIVE)
                    .build();
        }

        if (dto.getClinicalNotes() != null) draft.setClinicalNotes(dto.getClinicalNotes());
        if (dto.getPresentingComplaint() != null) draft.setPresentingComplaint(dto.getPresentingComplaint());
        if (dto.getExaminationFindings() != null) draft.setExaminationFindings(dto.getExaminationFindings());
        if (dto.getWorkingDiagnosis() != null) draft.setWorkingDiagnosis(dto.getWorkingDiagnosis());
        if (dto.getAdviceToPatient() != null) draft.setAdviceToPatient(dto.getAdviceToPatient());
        if (dto.getDoctorDiscountPct() != null) draft.setDoctorDiscountPct(validPct(dto.getDoctorDiscountPct()));
        if (dto.getPharmacyDiscountPct() != null) draft.setPharmacyDiscountPct(validPct(dto.getPharmacyDiscountPct()));
        draft.setUpdatedAt(LocalDateTime.now());
        draft.setUpdatedBy(user);

        return toDto(consultationRepository.saveAndFlush(draft));
    }

    @Override
    public VisitConsultationDto complete(UUID tenantId, UUID currentUserId, UUID visitId) {
        Visit visit = loadVisit(tenantId, visitId);

        if (visit.getStatus() != Visit.Status.OPEN) {
            throw new InvalidRequestException("Cannot complete a " + visit.getStatus() + " visit");
        }

        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("Current user not found"));

        VisitConsultation draft = consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)
                .orElseGet(() -> VisitConsultation.builder()
                        .tenant(visit.getTenant())
                        .visit(visit)
                        .status(VisitConsultation.Status.ACTIVE)
                        .build());

        if (draft.getStatus() != VisitConsultation.Status.ACTIVE) {
            throw new InvalidRequestException("Consultation draft is " + draft.getStatus());
        }

        String summary = buildSummary(draft);
        if (!summary.isBlank()) {
            visitNoteRepository.save(VisitNote.builder()
                    .visit(visit)
                    .note(summary)
                    .recordedBy(user)
                    .build());
        }

        applyDiscountsToBill(tenantId, currentUserId, visitId, draft);

        draft.setStatus(VisitConsultation.Status.COMPLETED);
        draft.setUpdatedAt(LocalDateTime.now());
        draft.setUpdatedBy(user);
        VisitConsultation saved = consultationRepository.saveAndFlush(draft);

        visit.setStatus(Visit.Status.CLOSED);
        visit.setUpdatedAt(LocalDateTime.now());
        visitRepository.save(visit);

        return toDto(saved);
    }

    @Override
    public void markAbandoned(UUID visitId) {
        consultationRepository.findByVisitId(visitId).ifPresent(draft -> {
            if (draft.getStatus() == VisitConsultation.Status.ACTIVE) {
                draft.setStatus(VisitConsultation.Status.ABANDONED);
                draft.setAbandonedAt(LocalDateTime.now());
                draft.setUpdatedAt(LocalDateTime.now());
                consultationRepository.save(draft);
            }
        });
    }

    @Override
    public int purgeAbandonedOlderThanDays(int retentionDays) {
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        return consultationRepository.deleteByStatusAndAbandonedAtBefore(VisitConsultation.Status.ABANDONED, cutoff);
    }

    // ---- helpers ----

    private Visit loadVisit(UUID tenantId, UUID visitId) {
        Visit visit = visitRepository.findById(visitId)
                .orElseThrow(() -> new VisitNotFoundException("Visit not found"));
        // Another tenant's visit is reported as not found (tenant isolation)
        if (!visit.getTenant().getId().equals(tenantId)) {
            throw new VisitNotFoundException("Visit not found");
        }
        return visit;
    }

    private Integer validPct(Integer pct) {
        if (pct < 0 || pct > 100) {
            throw new InvalidRequestException("Discount percentage must be between 0 and 100");
        }
        return pct;
    }

    private void applyDiscountsToBill(UUID tenantId, UUID currentUserId, UUID visitId, VisitConsultation draft) {
        if (draft.getDoctorDiscountPct() == null && draft.getPharmacyDiscountPct() == null) {
            return;
        }
        prescriptionRepository.findByVisitId(visitId).ifPresent(prescription -> {
            BillResponseDto bill = billService.getBillByPrescriptionId(tenantId, prescription.getId());
            BillDiscountUpdateDto discounts = new BillDiscountUpdateDto();
            discounts.setDoctorDiscountPct(draft.getDoctorDiscountPct());
            discounts.setPharmacyDiscountPct(draft.getPharmacyDiscountPct());
            billService.updateDiscounts(tenantId, currentUserId, bill.getId(), discounts);
        });
    }

    private String buildSummary(VisitConsultation d) {
        List<String> parts = new ArrayList<>();
        if (d.getClinicalNotes() != null && !d.getClinicalNotes().isBlank()) {
            parts.add(d.getClinicalNotes().trim());
        }
        addPart(parts, "Presenting complaint", d.getPresentingComplaint());
        addPart(parts, "Examination findings", d.getExaminationFindings());
        addPart(parts, "Working diagnosis", d.getWorkingDiagnosis());
        addPart(parts, "Advice to patient", d.getAdviceToPatient());
        return String.join("\n", parts);
    }

    private void addPart(List<String> parts, String label, String value) {
        if (value != null && !value.isBlank()) {
            parts.add(label + ": " + value.trim());
        }
    }

    private VisitConsultationDto emptyDraft(UUID visitId) {
        return VisitConsultationDto.builder()
                .visitId(visitId)
                .status(VisitConsultation.Status.ACTIVE.name())
                .version(0L)
                .build();
    }

    private VisitConsultationDto toDto(VisitConsultation c) {
        return VisitConsultationDto.builder()
                .visitId(c.getVisit().getId())
                .clinicalNotes(c.getClinicalNotes())
                .presentingComplaint(c.getPresentingComplaint())
                .examinationFindings(c.getExaminationFindings())
                .workingDiagnosis(c.getWorkingDiagnosis())
                .adviceToPatient(c.getAdviceToPatient())
                .doctorDiscountPct(c.getDoctorDiscountPct())
                .pharmacyDiscountPct(c.getPharmacyDiscountPct())
                .status(c.getStatus().name())
                .version((c.getVersion() == null ? 0L : c.getVersion()) + 1)
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
