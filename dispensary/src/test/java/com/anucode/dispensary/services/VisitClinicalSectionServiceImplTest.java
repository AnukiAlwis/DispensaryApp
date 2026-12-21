package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.InvestigationItemDto;
import com.anucode.dispensary.dtos.OutsidePrescriptionItemDto;
import com.anucode.dispensary.dtos.SectionListDto;
import com.anucode.dispensary.dtos.SectionListUpdateDto;
import com.anucode.dispensary.dtos.TreatmentItemDto;
import com.anucode.dispensary.dtos.VisitClinicalDetailDto;
import com.anucode.dispensary.entities.OutsidePrescriptionItem;
import com.anucode.dispensary.entities.Tenant;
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
import com.anucode.dispensary.services.serviceImpl.VisitClinicalSectionServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VisitClinicalSectionServiceImplTest {

    @Mock VisitInvestigationRepository investigationRepository;
    @Mock VisitTreatmentRepository treatmentRepository;
    @Mock OutsidePrescriptionItemRepository outsideRepository;
    @Mock VisitRepository visitRepository;
    @Mock VisitConsultationRepository consultationRepository;
    @Mock VisitConsultationService consultationService;
    @Mock BillService billService;

    VisitClinicalSectionServiceImpl service;

    UUID tenantId = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    UUID visitId = UUID.randomUUID();
    Visit visit;
    VisitConsultation draft;

    // in-memory stand-ins for the three tables
    List<VisitInvestigation> investigations = new ArrayList<>();
    List<VisitTreatment> treatments = new ArrayList<>();
    List<OutsidePrescriptionItem> outside = new ArrayList<>();

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        service = new VisitClinicalSectionServiceImpl(investigationRepository, treatmentRepository, outsideRepository,
                visitRepository, consultationRepository, consultationService, billService);

        Tenant tenant = new Tenant();
        tenant.setId(tenantId);
        visit = new Visit();
        visit.setId(visitId);
        visit.setTenant(tenant);
        visit.setStatus(Visit.Status.OPEN);
        draft = VisitConsultation.builder().tenant(tenant).visit(visit).status(VisitConsultation.Status.ACTIVE).build();

        lenient().when(consultationService.prepareDraftForWrite(eq(tenantId), eq(userId), eq(visitId), any())).thenReturn(draft);
        lenient().when(consultationService.saveTouchedDraft(draft, userId)).thenReturn(7L);

        lenient().when(investigationRepository.findByVisitIdOrderBySortOrderAsc(visitId)).thenAnswer(i -> new ArrayList<>(investigations));
        lenient().doAnswer(i -> { investigations.clear(); return null; }).when(investigationRepository).deleteAll(any(Iterable.class));
        lenient().when(investigationRepository.saveAll(any())).thenAnswer(i -> { investigations.addAll((List<VisitInvestigation>) i.getArgument(0)); return i.getArgument(0); });

        lenient().when(treatmentRepository.findByVisitIdOrderBySortOrderAsc(visitId)).thenAnswer(i -> new ArrayList<>(treatments));
        lenient().doAnswer(i -> { treatments.clear(); return null; }).when(treatmentRepository).deleteAll(any(Iterable.class));
        lenient().when(treatmentRepository.saveAll(any())).thenAnswer(i -> { treatments.addAll((List<VisitTreatment>) i.getArgument(0)); return i.getArgument(0); });

        lenient().when(outsideRepository.findByVisitIdOrderBySortOrderAsc(visitId)).thenAnswer(i -> new ArrayList<>(outside));
        lenient().doAnswer(i -> { outside.clear(); return null; }).when(outsideRepository).deleteAll(any(Iterable.class));
        lenient().when(outsideRepository.saveAll(any())).thenAnswer(i -> { outside.addAll((List<OutsidePrescriptionItem>) i.getArgument(0)); return i.getArgument(0); });
    }

    private <T> SectionListUpdateDto<T> update(List<T> items) {
        SectionListUpdateDto<T> dto = new SectionListUpdateDto<>();
        dto.setVersion(3L);
        dto.setItems(items);
        return dto;
    }

    private TreatmentItemDto treatment(String name, String notes, String fee) {
        return new TreatmentItemDto(name, notes, fee == null ? null : new BigDecimal(fee));
    }

    private void seedTreatment(String name, String notes, String fee) {
        treatments.add(VisitTreatment.builder().tenant(visit.getTenant()).visit(visit).name(name).notes(notes)
                .fee(fee == null ? null : new BigDecimal(fee)).sortOrder(treatments.size()).build());
    }

    // ------------------------------------------------------------ replace-list + ordering

    @Test
    void replaceInvestigationsReplacesTheWholeListAndKeepsTheOrder() {
        investigations.add(VisitInvestigation.builder().test("old").sortOrder(0).visit(visit).tenant(visit.getTenant()).build());

        SectionListDto<InvestigationItemDto> result = service.replaceInvestigations(tenantId, userId, visitId, update(List.of(
                new InvestigationItemDto("Throat swab", "culture"),
                new InvestigationItemDto("FBC", null),
                new InvestigationItemDto("CRP", "urgent"))));

        assertEquals(List.of("Throat swab", "FBC", "CRP"), result.getItems().stream().map(InvestigationItemDto::getTest).toList());
        assertEquals("culture", result.getItems().get(0).getNotes());
        assertEquals(List.of(0, 1, 2), investigations.stream().map(VisitInvestigation::getSortOrder).toList());
        assertEquals(3, investigations.size()); // the old row is gone
    }

    @Test
    void listSavesReturnTheNewDraftVersionAndPassTheClientVersionToTheSharedGuard() {
        SectionListDto<InvestigationItemDto> result = service.replaceInvestigations(tenantId, userId, visitId, update(List.of()));

        assertEquals(7L, result.getVersion());
        verify(consultationService).prepareDraftForWrite(tenantId, userId, visitId, 3L);
        verify(consultationService).saveTouchedDraft(draft, userId);
    }

    @Test
    void saveIsRefusedAndNothingIsWrittenWhenTheDraftGuardRejectsIt() {
        // closed visit / stale version / abandoned draft: the shared guard throws before any write
        when(consultationService.prepareDraftForWrite(eq(tenantId), eq(userId), eq(visitId), any()))
                .thenThrow(new InvalidRequestException("Cannot update consultation for a CLOSED visit"));

        assertThrows(InvalidRequestException.class, () -> service.replaceTreatments(tenantId, userId, visitId,
                update(List.of(treatment("Dressing", null, "100.00")))));
        assertThrows(InvalidRequestException.class, () -> service.replaceOutsidePrescription(tenantId, userId, visitId,
                update(List.of(new OutsidePrescriptionItemDto("Cetirizine", null, null, 5, null)))));

        verify(treatmentRepository, never()).saveAll(any());
        verify(outsideRepository, never()).saveAll(any());
        verify(consultationService, never()).saveTouchedDraft(any(), any());
    }

    // ------------------------------------------------------------ treatment fee validation

    @Test
    void negativeFeeIsRejectedAndTheExistingTreatmentsAreLeftUntouched() {
        seedTreatment("Nebulisation", null, "600.00");

        assertThrows(InvalidRequestException.class, () -> service.replaceTreatments(tenantId, userId, visitId,
                update(List.of(treatment("Nebulisation", null, "-50")))));

        assertEquals(1, treatments.size());
        verify(treatmentRepository, never()).deleteAll(any(Iterable.class));
    }

    @Test
    void moreThanTwoDecimalPlacesIsRejected() {
        assertThrows(InvalidRequestException.class, () -> service.replaceTreatments(tenantId, userId, visitId,
                update(List.of(treatment("Dressing", null, "100.555")))));
        verify(treatmentRepository, never()).saveAll(any());
    }

    @Test
    void feeIsOptionalZeroAndTwoDecimalsAreAccepted() {
        SectionListDto<TreatmentItemDto> result = service.replaceTreatments(tenantId, userId, visitId, update(List.of(
                treatment("Wound dressing", "iodine", null),
                treatment("Free review", null, "0"),
                treatment("Nebulisation", null, "600.5"))));

        assertNull(result.getItems().get(0).getFee());
        assertEquals(0, new BigDecimal("0").compareTo(result.getItems().get(1).getFee()));
        assertEquals(new BigDecimal("600.50"), result.getItems().get(2).getFee()); // normalised to 2 decimals
    }

    // ------------------------------------------------------------ stale detection (billing inputs)

    @Test
    void addingAPricedTreatmentMarksTheBillingInputsChanged() {
        assertNull(visit.getBillingInputsChangedAt());

        service.replaceTreatments(tenantId, userId, visitId, update(List.of(treatment("Nebulisation", null, "600.00"))));

        assertNotNull(visit.getBillingInputsChangedAt());
        verify(visitRepository).save(visit);
        // an already-calculated bill is brought up to date straight away
        verify(billService).recalculateIfAlreadyCalculated(visitId);
    }

    @Test
    void changingAFeeMarksTheBillingInputsChanged() {
        seedTreatment("Nebulisation", null, "600.00");

        service.replaceTreatments(tenantId, userId, visitId, update(List.of(treatment("Nebulisation", null, "650.00"))));

        assertNotNull(visit.getBillingInputsChangedAt());
    }

    @Test
    void removingAPricedTreatmentMarksTheBillingInputsChanged() {
        seedTreatment("Nebulisation", null, "600.00");

        service.replaceTreatments(tenantId, userId, visitId, update(List.of()));

        assertNotNull(visit.getBillingInputsChangedAt());
    }

    @Test
    void editingOnlyTheNotesOfAPricedTreatmentDoesNotMarkTheBillStale() {
        seedTreatment("Nebulisation", "old notes", "600.00");

        // same fee written with a different scale, plus changed notes and a renamed row
        service.replaceTreatments(tenantId, userId, visitId, update(List.of(treatment("Nebuliser therapy", "new notes", "600"))));

        assertNull(visit.getBillingInputsChangedAt());
        verify(visitRepository, never()).save(any());
        verify(billService, never()).recalculateIfAlreadyCalculated(any());
    }

    @Test
    void addingOrRemovingAnUnpricedTreatmentDoesNotMarkTheBillStale() {
        service.replaceTreatments(tenantId, userId, visitId, update(List.of(
                treatment("Dressing", null, null), treatment("Review", null, "0"))));
        assertNull(visit.getBillingInputsChangedAt());

        service.replaceTreatments(tenantId, userId, visitId, update(List.of()));
        assertNull(visit.getBillingInputsChangedAt());
        verify(visitRepository, never()).save(any());
        verify(billService, never()).recalculateIfAlreadyCalculated(any());
    }

    @Test
    void reorderingPricedTreatmentsDoesNotChangeWhatIsBilled() {
        seedTreatment("A", null, "100.00");
        seedTreatment("B", null, "250.00");

        service.replaceTreatments(tenantId, userId, visitId, update(List.of(
                treatment("B", null, "250.00"), treatment("A", null, "100.00"))));

        assertNull(visit.getBillingInputsChangedAt());
    }

    @Test
    void outsidePrescriptionIsNeverBilledSoItNeverMarksTheBillStale() {
        service.replaceOutsidePrescription(tenantId, userId, visitId, update(List.of(
                new OutsidePrescriptionItemDto("Cetirizine 10 mg", "1 tab", "Nocte", 5, "buy at any pharmacy"))));

        assertNull(visit.getBillingInputsChangedAt());
        verify(visitRepository, never()).save(any());
        assertEquals(1, outside.size());
        assertEquals("Cetirizine 10 mg", outside.get(0).getDrug());
    }

    // ------------------------------------------------------------ history detail

    @Test
    void clinicalDetailForHistoryContainsNoFees() {
        seedTreatment("Nebulisation", "salbutamol", "600.00");
        draft.setWorkingDiagnosis("Acute asthma");
        draft.setAdviceToPatient("Rest");
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(java.util.Optional.of(draft));

        VisitClinicalDetailDto detail = service.getClinicalDetail(tenantId, visitId);

        assertEquals("Acute asthma", detail.getWorkingDiagnosis());
        assertEquals("Rest", detail.getAdviceToPatient());
        assertEquals(1, detail.getTreatments().size());
        assertEquals("Nebulisation", detail.getTreatments().get(0).getName());
        assertEquals("salbutamol", detail.getTreatments().get(0).getNotes());
        // the summary type has no fee field at all
        assertFalse(java.util.Arrays.stream(VisitClinicalDetailDto.TreatmentSummaryDto.class.getDeclaredFields())
                .anyMatch(f -> f.getName().toLowerCase().contains("fee") || f.getName().toLowerCase().contains("price")));
    }
}
