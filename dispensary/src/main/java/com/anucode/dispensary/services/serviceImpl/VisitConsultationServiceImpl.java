package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.BillDiscountUpdateDto;
import com.anucode.dispensary.dtos.BillResponseDto;
import com.anucode.dispensary.dtos.VisitConsultationDto;
import com.anucode.dispensary.dtos.VisitConsultationUpdateDto;
import com.anucode.dispensary.entities.QueueEntry;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitConsultation;
import com.anucode.dispensary.entities.VisitNote;
import com.anucode.dispensary.exception.ConsultationVersionConflictException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.UserNotFoundException;
import com.anucode.dispensary.exception.VisitNotFoundException;
import com.anucode.dispensary.repos.PrescriptionRepository;
import com.anucode.dispensary.repos.QueueEntryRepository;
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
    private final QueueEntryRepository queueEntryRepository;

    public VisitConsultationServiceImpl(VisitConsultationRepository consultationRepository,
                                        VisitRepository visitRepository,
                                        UserRepository userRepository,
                                        VisitNoteRepository visitNoteRepository,
                                        PrescriptionRepository prescriptionRepository,
                                        BillService billService,
                                        QueueEntryRepository queueEntryRepository) {
        this.consultationRepository = consultationRepository;
        this.visitRepository = visitRepository;
        this.userRepository = userRepository;
        this.visitNoteRepository = visitNoteRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.billService = billService;
        this.queueEntryRepository = queueEntryRepository;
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
        VisitConsultation draft = prepareDraftForWrite(tenantId, currentUserId, visitId, dto.getVersion());

        if (dto.getClinicalNotes() != null) draft.setClinicalNotes(dto.getClinicalNotes());
        if (dto.getPresentingComplaint() != null) draft.setPresentingComplaint(dto.getPresentingComplaint());
        if (dto.getExaminationFindings() != null) draft.setExaminationFindings(dto.getExaminationFindings());
        if (dto.getWorkingDiagnosis() != null) draft.setWorkingDiagnosis(dto.getWorkingDiagnosis());
        if (dto.getAdviceToPatient() != null) draft.setAdviceToPatient(dto.getAdviceToPatient());
        if (dto.getDoctorDiscountPct() != null) draft.setDoctorDiscountPct(validPct(dto.getDoctorDiscountPct()));
        if (dto.getPharmacyDiscountPct() != null) draft.setPharmacyDiscountPct(validPct(dto.getPharmacyDiscountPct()));
        if (dto.getTreatmentDiscountPct() != null) draft.setTreatmentDiscountPct(validPct(dto.getTreatmentDiscountPct()));

        return toDto(saveTouchedDraftEntity(draft, currentUserId));
    }

    @Override
    public VisitConsultation prepareDraftForWrite(UUID tenantId, UUID currentUserId, UUID visitId, Long clientVersion) {
        Visit visit = loadVisit(tenantId, visitId);

        if (visit.getStatus() != Visit.Status.OPEN) {
            throw new InvalidRequestException("Cannot update consultation for a " + visit.getStatus() + " visit");
        }

        VisitConsultation draft = consultationRepository.findByTenantIdAndVisitId(tenantId, visitId).orElse(null);

        // Client-facing version: 0 = nothing saved yet, then 1, 2, ... (JPA row version + 1),
        // so an empty draft and a freshly created one can never be confused.
        long storedVersion = draft == null ? 0L : draft.getVersion() + 1;
        if (clientVersion == null || clientVersion != storedVersion) {
            VisitConsultationDto current = draft == null ? emptyDraft(visitId) : toDto(draft);
            throw new ConsultationVersionConflictException(
                    "Consultation was changed elsewhere. Reloaded the latest saved version.", current);
        }

        if (draft != null && draft.getStatus() != VisitConsultation.Status.ACTIVE) {
            throw new InvalidRequestException("Consultation draft is " + draft.getStatus() + " and read-only");
        }

        if (draft == null) {
            draft = VisitConsultation.builder()
                    .tenant(visit.getTenant())
                    .visit(visit)
                    .status(VisitConsultation.Status.ACTIVE)
                    .build();
        }
        return draft;
    }

    @Override
    public long saveTouchedDraft(VisitConsultation draft, UUID currentUserId) {
        return toDto(saveTouchedDraftEntity(draft, currentUserId)).getVersion();
    }

    private VisitConsultation saveTouchedDraftEntity(VisitConsultation draft, UUID currentUserId) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("Current user not found"));
        draft.setUpdatedAt(LocalDateTime.now());
        draft.setUpdatedBy(user);
        // saveAndFlush bumps the JPA row version even when only child rows changed
        return consultationRepository.saveAndFlush(draft);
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

        // A consultation can only be completed with a calculated, up-to-date bill (also enforced in the UI)
        assertBillIsCurrent(tenantId, visitId);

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

        // The patient leaves the queue in the same step, so the visit and the queue entry cannot disagree
        QueueEntry entry = visit.getQueueEntry();
        if (entry != null && entry.getStatus() == QueueEntry.Status.IN_PROGRESS) {
            entry.setStatus(QueueEntry.Status.SERVED);
            entry.setServedAt(LocalDateTime.now());
            queueEntryRepository.save(entry);
        }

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

    /** Rejects completion when the bill is missing, never calculated, or stale. */
    private void assertBillIsCurrent(UUID tenantId, UUID visitId) {
        BillResponseDto bill = prescriptionRepository.findByVisitId(visitId)
                .map(p -> {
                    try {
                        return billService.getBillByPrescriptionId(tenantId, p.getId());
                    } catch (RuntimeException notFound) {
                        return null;
                    }
                })
                .orElse(null);

        if (bill == null) {
            throw new InvalidRequestException("Cannot complete: this visit has no bill. Calculate the bill first.");
        }
        if (bill.getCalculatedAt() == null) {
            throw new InvalidRequestException("Cannot complete: the bill has not been calculated.");
        }
        if (Boolean.TRUE.equals(bill.getIsStale())) {
            throw new InvalidRequestException(
                    "Cannot complete: the prescription or treatments changed after the bill was calculated. Recalculate the bill.");
        }
    }

    private void applyDiscountsToBill(UUID tenantId, UUID currentUserId, UUID visitId, VisitConsultation draft) {
        if (draft.getDoctorDiscountPct() == null && draft.getPharmacyDiscountPct() == null
                && draft.getTreatmentDiscountPct() == null) {
            return;
        }
        prescriptionRepository.findByVisitId(visitId).ifPresent(prescription -> {
            BillResponseDto bill = billService.getBillByPrescriptionId(tenantId, prescription.getId());
            BillDiscountUpdateDto discounts = new BillDiscountUpdateDto();
            discounts.setDoctorDiscountPct(draft.getDoctorDiscountPct());
            discounts.setPharmacyDiscountPct(draft.getPharmacyDiscountPct());
            discounts.setTreatmentDiscountPct(draft.getTreatmentDiscountPct());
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
                .treatmentDiscountPct(c.getTreatmentDiscountPct())
                .status(c.getStatus().name())
                .version((c.getVersion() == null ? 0L : c.getVersion()) + 1)
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
