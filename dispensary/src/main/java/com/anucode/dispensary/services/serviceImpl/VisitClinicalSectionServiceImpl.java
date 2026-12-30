package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.InvestigationItemDto;
import com.anucode.dispensary.dtos.OutsidePrescriptionItemDto;
import com.anucode.dispensary.dtos.SectionListDto;
import com.anucode.dispensary.dtos.SectionListUpdateDto;
import com.anucode.dispensary.dtos.TreatmentItemDto;
import com.anucode.dispensary.dtos.VisitClinicalDetailDto;
import com.anucode.dispensary.entities.OutsidePrescriptionItem;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitConsultation;
import com.anucode.dispensary.entities.VisitInvestigation;
import com.anucode.dispensary.entities.VisitTreatment;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.repos.OutsidePrescriptionItemRepository;
import com.anucode.dispensary.repos.VisitConsultationRepository;
import com.anucode.dispensary.repos.VisitInvestigationRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.repos.VisitTreatmentRepository;
import com.anucode.dispensary.services.VisitClinicalSectionService;
import com.anucode.dispensary.services.BillService;
import com.anucode.dispensary.services.VisitConsultationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class VisitClinicalSectionServiceImpl implements VisitClinicalSectionService {

    private final VisitInvestigationRepository investigationRepository;
    private final VisitTreatmentRepository treatmentRepository;
    private final OutsidePrescriptionItemRepository outsideRepository;
    private final VisitRepository visitRepository;
    private final VisitConsultationRepository consultationRepository;
    private final VisitConsultationService consultationService;
    private final BillService billService;

    public VisitClinicalSectionServiceImpl(VisitInvestigationRepository investigationRepository,
                                           VisitTreatmentRepository treatmentRepository,
                                           OutsidePrescriptionItemRepository outsideRepository,
                                           VisitRepository visitRepository,
                                           VisitConsultationRepository consultationRepository,
                                           VisitConsultationService consultationService,
                                           BillService billService) {
        this.investigationRepository = investigationRepository;
        this.treatmentRepository = treatmentRepository;
        this.outsideRepository = outsideRepository;
        this.visitRepository = visitRepository;
        this.consultationRepository = consultationRepository;
        this.consultationService = consultationService;
        this.billService = billService;
    }

    // ---------------------------------------------------------------- investigations

    @Override
    @Transactional(readOnly = true)
    public SectionListDto<InvestigationItemDto> getInvestigations(UUID tenantId, UUID visitId) {
        long version = consultationService.get(tenantId, visitId).getVersion(); // also checks tenant/visit
        return new SectionListDto<>(version, investigationDtos(visitId));
    }

    @Override
    public SectionListDto<InvestigationItemDto> replaceInvestigations(UUID tenantId, UUID currentUserId, UUID visitId,
                                                                     SectionListUpdateDto<InvestigationItemDto> request) {
        VisitConsultation draft = consultationService.prepareDraftForWrite(tenantId, currentUserId, visitId, request.getVersion());
        Visit visit = draft.getVisit();

        investigationRepository.deleteAll(investigationRepository.findByVisitIdOrderBySortOrderAsc(visitId));
        List<VisitInvestigation> rows = new ArrayList<>();
        int order = 0;
        for (InvestigationItemDto item : request.getItems()) {
            rows.add(VisitInvestigation.builder()
                    .tenant(visit.getTenant())
                    .visit(visit)
                    .test(requireText(item.getTest(), "Test name"))
                    .notes(item.getNotes())
                    .sortOrder(order++)
                    .build());
        }
        investigationRepository.saveAll(rows);

        long version = consultationService.saveTouchedDraft(draft, currentUserId);
        return new SectionListDto<>(version, investigationDtos(visitId));
    }

    // ---------------------------------------------------------------- treatments

    @Override
    @Transactional(readOnly = true)
    public SectionListDto<TreatmentItemDto> getTreatments(UUID tenantId, UUID visitId) {
        long version = consultationService.get(tenantId, visitId).getVersion();
        return new SectionListDto<>(version, treatmentDtos(visitId));
    }

    @Override
    public SectionListDto<TreatmentItemDto> replaceTreatments(UUID tenantId, UUID currentUserId, UUID visitId,
                                                             SectionListUpdateDto<TreatmentItemDto> request) {
        VisitConsultation draft = consultationService.prepareDraftForWrite(tenantId, currentUserId, visitId, request.getVersion());
        Visit visit = draft.getVisit();

        List<VisitTreatment> existing = treatmentRepository.findByVisitIdOrderBySortOrderAsc(visitId);
        List<BigDecimal> feesBefore = billedFees(existing.stream().map(VisitTreatment::getFee).toList());

        List<VisitTreatment> rows = new ArrayList<>();
        int order = 0;
        for (TreatmentItemDto item : request.getItems()) {
            rows.add(VisitTreatment.builder()
                    .tenant(visit.getTenant())
                    .visit(visit)
                    .name(requireText(item.getName(), "Treatment name"))
                    .notes(item.getNotes())
                    .fee(normaliseFee(item.getFee()))
                    .sortOrder(order++)
                    .build());
        }

        treatmentRepository.deleteAll(existing);
        treatmentRepository.saveAll(rows);

        // The bill only needs recalculating when what is billed really changed: a fee added or
        // changed, or a priced treatment added/removed. Notes-only edits and unpriced rows do not.
        List<BigDecimal> feesAfter = billedFees(rows.stream().map(VisitTreatment::getFee).toList());
        if (!feesBefore.equals(feesAfter)) {
            markBillingInputsChanged(visit);
        }

        long version = consultationService.saveTouchedDraft(draft, currentUserId);
        return new SectionListDto<>(version, treatmentDtos(visitId));
    }

    // ---------------------------------------------------------------- outside prescription

    @Override
    @Transactional(readOnly = true)
    public SectionListDto<OutsidePrescriptionItemDto> getOutsidePrescription(UUID tenantId, UUID visitId) {
        long version = consultationService.get(tenantId, visitId).getVersion();
        return new SectionListDto<>(version, outsideDtos(visitId));
    }

    @Override
    public SectionListDto<OutsidePrescriptionItemDto> replaceOutsidePrescription(UUID tenantId, UUID currentUserId, UUID visitId,
                                                                                SectionListUpdateDto<OutsidePrescriptionItemDto> request) {
        VisitConsultation draft = consultationService.prepareDraftForWrite(tenantId, currentUserId, visitId, request.getVersion());
        Visit visit = draft.getVisit();

        outsideRepository.deleteAll(outsideRepository.findByVisitIdOrderBySortOrderAsc(visitId));
        List<OutsidePrescriptionItem> rows = new ArrayList<>();
        int order = 0;
        for (OutsidePrescriptionItemDto item : request.getItems()) {
            rows.add(OutsidePrescriptionItem.builder()
                    .tenant(visit.getTenant())
                    .visit(visit)
                    .drug(requireText(item.getDrug(), "Drug name"))
                    .dose(item.getDose())
                    .frequency(item.getFrequency())
                    .days(item.getDays())
                    .notes(item.getNotes())
                    .sortOrder(order++)
                    .build());
        }
        // Outside drugs are never billed and never touch stock: no billing-input bump here.
        outsideRepository.saveAll(rows);

        long version = consultationService.saveTouchedDraft(draft, currentUserId);
        return new SectionListDto<>(version, outsideDtos(visitId));
    }

    // ---------------------------------------------------------------- history detail

    @Override
    @Transactional(readOnly = true)
    public VisitClinicalDetailDto getClinicalDetail(UUID tenantId, UUID visitId) {
        VisitConsultation draft = consultationRepository.findByTenantIdAndVisitId(tenantId, visitId).orElse(null);

        return VisitClinicalDetailDto.builder()
                .presentingComplaint(draft == null ? null : draft.getPresentingComplaint())
                .examinationFindings(draft == null ? null : draft.getExaminationFindings())
                .workingDiagnosis(draft == null ? null : draft.getWorkingDiagnosis())
                .adviceToPatient(draft == null ? null : draft.getAdviceToPatient())
                .investigations(investigationDtos(visitId))
                // Fees are deliberately left out: visit history is clinical, not billing.
                .treatments(treatmentRepository.findByVisitIdOrderBySortOrderAsc(visitId).stream()
                        .map(t -> VisitClinicalDetailDto.TreatmentSummaryDto.builder()
                                .name(t.getName())
                                .notes(t.getNotes())
                                .build())
                        .toList())
                .outsidePrescription(outsideDtos(visitId))
                .build();
    }

    // ---------------------------------------------------------------- helpers

    /** Flags the change, then brings an already-calculated bill up to date straight away. */
    private void markBillingInputsChanged(Visit visit) {
        visit.setBillingInputsChangedAt(LocalDateTime.now());
        visitRepository.save(visit);
        billService.recalculateIfAlreadyCalculated(visit.getId());
    }

    /** Positive fees only, scaled to 2 decimals and sorted, so two lists compare equal when the billed fees match. */
    static List<BigDecimal> billedFees(List<BigDecimal> fees) {
        return fees.stream()
                .filter(f -> f != null && f.signum() > 0)
                .map(f -> f.setScale(2, RoundingMode.HALF_UP))
                .sorted(Comparator.naturalOrder())
                .toList();
    }

    private BigDecimal normaliseFee(BigDecimal fee) {
        if (fee == null) return null;
        if (fee.signum() < 0) {
            throw new InvalidRequestException("Treatment fee cannot be negative");
        }
        if (fee.stripTrailingZeros().scale() > 2) {
            throw new InvalidRequestException("Treatment fee must have at most 2 decimal places");
        }
        return fee.setScale(2, RoundingMode.HALF_UP);
    }

    private String requireText(String value, String label) {
        if (value == null || value.isBlank()) {
            throw new InvalidRequestException(label + " is required");
        }
        return value.trim();
    }

    private List<InvestigationItemDto> investigationDtos(UUID visitId) {
        return investigationRepository.findByVisitIdOrderBySortOrderAsc(visitId).stream()
                .map(i -> new InvestigationItemDto(i.getTest(), i.getNotes()))
                .toList();
    }

    private List<TreatmentItemDto> treatmentDtos(UUID visitId) {
        return treatmentRepository.findByVisitIdOrderBySortOrderAsc(visitId).stream()
                .map(t -> new TreatmentItemDto(t.getName(), t.getNotes(), t.getFee()))
                .toList();
    }

    private List<OutsidePrescriptionItemDto> outsideDtos(UUID visitId) {
        return outsideRepository.findByVisitIdOrderBySortOrderAsc(visitId).stream()
                .map(o -> new OutsidePrescriptionItemDto(o.getDrug(), o.getDose(), o.getFrequency(), o.getDays(), o.getNotes()))
                .toList();
    }
}
