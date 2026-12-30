package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.VisitClinicalDetailDto;
import com.anucode.dispensary.dtos.VisitHistoryItemDto;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.PrescriptionItem;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitNote;
import com.anucode.dispensary.exception.PatientNotFoundException;
import com.anucode.dispensary.repos.PatientRepository;
import com.anucode.dispensary.repos.PrescriptionItemRepository;
import com.anucode.dispensary.repos.PrescriptionRepository;
import com.anucode.dispensary.repos.VisitNoteRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.services.PatientVisitHistoryService;
import com.anucode.dispensary.services.VisitClinicalSectionService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class PatientVisitHistoryServiceImpl implements PatientVisitHistoryService {

    static final int MAX_PAGE_SIZE = 100;

    private final PatientRepository patientRepository;
    private final VisitRepository visitRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final PrescriptionItemRepository prescriptionItemRepository;
    private final VisitNoteRepository visitNoteRepository;
    private final VisitClinicalSectionService clinicalSectionService;

    public PatientVisitHistoryServiceImpl(PatientRepository patientRepository,
                                          VisitRepository visitRepository,
                                          PrescriptionRepository prescriptionRepository,
                                          PrescriptionItemRepository prescriptionItemRepository,
                                          VisitNoteRepository visitNoteRepository,
                                          VisitClinicalSectionService clinicalSectionService) {
        this.patientRepository = patientRepository;
        this.visitRepository = visitRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.prescriptionItemRepository = prescriptionItemRepository;
        this.visitNoteRepository = visitNoteRepository;
        this.clinicalSectionService = clinicalSectionService;
    }

    @Override
    public VisitHistoryItemDto.PageDto getVisitHistory(UUID tenantId, UUID patientId, int page, int size) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new PatientNotFoundException("Patient not found"));
        if (!patient.getTenant().getId().equals(tenantId)) {
            throw new PatientNotFoundException("Patient not found"); // tenant isolation
        }

        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));

        // Only completed (closed) visits, newest first; in-progress and cancelled visits are excluded.
        Page<Visit> visits = visitRepository.findByTenantIdAndPatientIdAndStatus(
                tenantId, patientId, Visit.Status.CLOSED,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "visitTime")));

        List<VisitHistoryItemDto> items = visits.getContent().stream().map(this::toItem).toList();

        return VisitHistoryItemDto.PageDto.builder()
                .items(items)
                .total(visits.getTotalElements())
                .page(safePage)
                .size(safeSize)
                .build();
    }

    private VisitHistoryItemDto toItem(Visit visit) {
        VisitClinicalDetailDto detail = clinicalSectionService.getClinicalDetail(visit.getTenant().getId(), visit.getId());

        List<VisitHistoryItemDto.PrescriptionLine> prescription = prescriptionRepository.findByVisitId(visit.getId())
                .map(rx -> prescriptionItemRepository.findByPrescriptionId(rx.getId()).stream()
                        .map(this::toLine)
                        .toList())
                .orElse(List.of());

        List<String> notes = visitNoteRepository.findByVisitIdOrderByRecordedAtAsc(visit.getId()).stream()
                .map(VisitNote::getNote)
                .filter(n -> n != null && !n.isBlank())
                .toList();

        return VisitHistoryItemDto.builder()
                .visitId(visit.getId())
                .visitTime(visit.getVisitTime())
                .doctorName(visit.getDoctor() == null ? null : visit.getDoctor().getFullName())
                .workingDiagnosis(detail.getWorkingDiagnosis())
                .clinicalDetail(detail)
                .prescription(prescription)
                .notes(notes)
                .build();
    }

    private VisitHistoryItemDto.PrescriptionLine toLine(PrescriptionItem item) {
        String name = item.getMedicine() == null ? "" : item.getMedicine().getName();
        String strength = item.getMedicine() == null ? null : item.getMedicine().getStrength();
        return VisitHistoryItemDto.PrescriptionLine.builder()
                .drug(strength == null || strength.isBlank() ? name : name + " " + strength)
                .dose(item.getDosage())
                .frequency(item.getFrequency())
                .days(item.getDurationDays())
                .build();
    }
}
