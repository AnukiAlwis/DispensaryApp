package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.BillCreateDto;
import com.anucode.dispensary.dtos.PrescriptionRequestDto;
import com.anucode.dispensary.dtos.QueueResponseDto;
import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.repos.*;
import com.anucode.dispensary.services.BillService;
import com.anucode.dispensary.services.PrescriptionService;
import com.anucode.dispensary.services.QueueService;
import com.anucode.dispensary.services.VisitConsultationService;
import com.anucode.dispensary.exception.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class QueueServiceImpl implements QueueService {

    private final QueueEntryRepository queueRepository;
    private final VisitRepository visitRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final BillRepository billRepository;
    private final PrescriptionService prescriptionService;
    private final BillService billService;
    private final VisitConsultationService visitConsultationService;

    // Allowed status transitions
    private static final Map<QueueEntry.Status, List<QueueEntry.Status>> ALLOWED_TRANSITIONS = Map.of(
            QueueEntry.Status.BOOKED, List.of(QueueEntry.Status.CHECKED_IN_WAITING, QueueEntry.Status.REMOVED, QueueEntry.Status.NO_SHOW),
            QueueEntry.Status.CHECKED_IN_WAITING, List.of(QueueEntry.Status.IN_PROGRESS, QueueEntry.Status.REMOVED),
            QueueEntry.Status.IN_PROGRESS, List.of(QueueEntry.Status.SERVED),
            QueueEntry.Status.SERVED, List.of(), // cannot change
            QueueEntry.Status.NO_SHOW, List.of(),
            QueueEntry.Status.REMOVED, List.of()
    );

    private QueueResponseDto mapToDto(QueueEntry entry) {
        QueueResponseDto dto = new QueueResponseDto();
        dto.setId(entry.getId());
        dto.setPatientId(entry.getPatient().getId());
        dto.setDoctorId(entry.getDoctor().getId());
        dto.setPatientName(entry.getPatient().getFirstName() + " " + entry.getPatient().getLastName());
        dto.setPatientContact(entry.getPatient().getContact());
        dto.setDoctorName(entry.getDoctor().getFullName());
        dto.setStatus(entry.getStatus().name());
        dto.setQueueNumber(entry.getQueueNumber());
        dto.setQueueDate(entry.getQueueDate());
        dto.setCreatedAt(entry.getCreatedAt());
        dto.setCheckedInAt(entry.getCheckedInAt());
        dto.setInProgressAt(entry.getInProgressAt());
        dto.setServedAt(entry.getServedAt());
        visitRepository.findByQueueEntryId(entry.getId()).ifPresent(v -> dto.setVisitId(v.getId()));
        return dto;
    }

    private QueueEntry loadEntry(UUID tenantId, UUID queueId) {
        QueueEntry entry = queueRepository.findById(queueId)
                .orElseThrow(() -> new QueueEntryNotFoundException("Queue entry not found"));
        if (!entry.getTenant().getId().equals(tenantId))
            throw new TenantMismatchException("Tenant mismatch");
        return entry;
    }

    /** A no-show or removed queue entry cancels its open visit and abandons the visit's consultation draft. */
    private void cancelLinkedVisit(QueueEntry entry) {
        visitRepository.findByQueueEntryId(entry.getId())
                .filter(v -> v.getStatus() == Visit.Status.OPEN)
                .ifPresent(v -> {
                    v.setStatus(Visit.Status.CANCELLED);
                    v.setUpdatedAt(LocalDateTime.now());
                    visitRepository.save(v);
                    visitConsultationService.markAbandoned(v.getId());
                });
    }

    private QueueEntry updateStatus(UUID tenantId, UUID queueId, QueueEntry.Status to, java.util.function.Consumer<QueueEntry> extraUpdater) {
        return updateStatus(loadEntry(tenantId, queueId), to, extraUpdater);
    }

    private QueueEntry updateStatus(QueueEntry entry, QueueEntry.Status to, java.util.function.Consumer<QueueEntry> extraUpdater) {
        List<QueueEntry.Status> allowed = ALLOWED_TRANSITIONS.get(entry.getStatus());
        if (!allowed.contains(to)) {
            throw new InvalidStatusTransitionException(
                    "Invalid status transition: Cannot change status from " + entry.getStatus() + " to " + to);
        }

        entry.setStatus(to);
        if (extraUpdater != null) extraUpdater.accept(entry);
        return entry;
    }

    @Override
    public QueueResponseDto checkIn(UUID tenantId, UUID currentUserId, UUID queueId) {
        QueueEntry entry = updateStatus(tenantId, queueId, QueueEntry.Status.CHECKED_IN_WAITING,
                e -> e.setCheckedInAt(LocalDateTime.now()));
        return mapToDto(entry);
    }

    @Override
    public QueueResponseDto startConsultation(UUID tenantId, UUID currentUserId, UUID queueId) {
        QueueEntry entry = loadEntry(tenantId, queueId);
        Visit visit = visitRepository.findByQueueEntryId(entry.getId())
                .orElseThrow(() -> new InvalidRequestException("This queue entry has no visit"));

        // Calling start again (a retry) on a consultation already in progress is allowed and changes nothing
        if (entry.getStatus() != QueueEntry.Status.IN_PROGRESS) {
            updateStatus(entry, QueueEntry.Status.IN_PROGRESS, e -> e.setInProgressAt(LocalDateTime.now()));
        }

        UUID prescriptionId = prescriptionRepository.findByVisitId(visit.getId())
                .map(Prescription::getId)
                .orElseGet(() -> {
                    PrescriptionRequestDto request = new PrescriptionRequestDto();
                    request.setVisitId(visit.getId());
                    request.setPatientId(visit.getPatient().getId());
                    return prescriptionService.createPrescription(tenantId, currentUserId, request);
                });

        UUID billId = billRepository.findByPrescription_Id(prescriptionId)
                .map(Bill::getId)
                .orElseGet(() -> {
                    BillCreateDto request = new BillCreateDto();
                    request.setVisitId(visit.getId());
                    return billService.createBill(tenantId, currentUserId, request);
                });

        QueueResponseDto dto = mapToDto(entry);
        dto.setVisitId(visit.getId());
        dto.setPrescriptionId(prescriptionId);
        dto.setBillId(billId);
        return dto;
    }

    @Override
    public QueueResponseDto serve(UUID tenantId, UUID currentUserId, UUID queueId) {
        QueueEntry entry = loadEntry(tenantId, queueId);
        // Completing the consultation already serves the entry; a second serve (old tab, retry) is harmless
        if (entry.getStatus() == QueueEntry.Status.SERVED) {
            return mapToDto(entry);
        }
        updateStatus(entry, QueueEntry.Status.SERVED, e -> e.setServedAt(LocalDateTime.now()));
        return mapToDto(entry);
    }

    @Override
    public QueueResponseDto markNoShow(UUID tenantId, UUID currentUserId, UUID queueId) {
        QueueEntry entry = updateStatus(tenantId, queueId, QueueEntry.Status.NO_SHOW, null);
        cancelLinkedVisit(entry);
        return mapToDto(entry);
    }

    @Override
    public QueueResponseDto remove(UUID tenantId, UUID currentUserId, UUID queueId) {
        QueueEntry entry = updateStatus(tenantId, queueId, QueueEntry.Status.REMOVED, null);
        cancelLinkedVisit(entry);
        return mapToDto(entry);
    }

    @Override
    public List<QueueResponseDto> getDoctorQueue(UUID tenantId, UUID doctorId) {
        return queueRepository.findByDoctorIdAndQueueDateOrderByQueueNumber(doctorId, LocalDate.now())
                .stream()
                .filter(e -> e.getTenant().getId().equals(tenantId))
                .filter(e -> e.getStatus() == QueueEntry.Status.BOOKED
                        || e.getStatus() == QueueEntry.Status.CHECKED_IN_WAITING
                        || e.getStatus() == QueueEntry.Status.IN_PROGRESS)
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public QueueResponseDto getQueueById(UUID tenantId, UUID queueId) {
        QueueEntry entry = queueRepository.findById(queueId)
                .orElseThrow(() -> new QueueEntryNotFoundException("Queue entry not found"));

        if (!entry.getTenant().getId().equals(tenantId))
            throw new TenantMismatchException("Tenant mismatch");

        return mapToDto(entry);
    }

    @Override
    public List<QueueResponseDto> searchQueueByPatientNameOrPhone(UUID tenantId, LocalDate queueDate, String searchTerm) {
        return queueRepository.searchByPatientNameOrPhone(tenantId, queueDate, searchTerm)
                .stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }
}
