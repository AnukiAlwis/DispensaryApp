package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.VisitBookingResponseDto;
import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.exception.DuplicateQueueEntryException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.NotFoundException;
import com.anucode.dispensary.exception.TenantMismatchException;
import com.anucode.dispensary.repos.*;
import com.anucode.dispensary.services.VisitBookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class VisitBookingServiceImpl implements VisitBookingService {

    /** Statuses that mean the patient is still waiting for, or with, the doctor. */
    static final List<QueueEntry.Status> ACTIVE_STATUSES = List.of(
            QueueEntry.Status.BOOKED, QueueEntry.Status.CHECKED_IN_WAITING, QueueEntry.Status.IN_PROGRESS);

    static final String DOCTOR_ROLE = "DOCTOR";

    private final TenantRepository tenantRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;
    private final QueueEntryRepository queueRepository;
    private final VisitRepository visitRepository;

    @Override
    public VisitBookingResponseDto book(UUID tenantId, UUID currentUserId, UUID patientId, UUID doctorId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new TenantMismatchException("Tenant not found"));

        // Another clinic's patient or doctor is answered as not found
        Patient patient = patientRepository.findById(patientId)
                .filter(p -> p.getTenant() != null && tenantId.equals(p.getTenant().getId()))
                .orElseThrow(() -> new NotFoundException("Patient not found"));

        User doctor = userRepository.findById(doctorId)
                .filter(u -> u.getTenant() != null && tenantId.equals(u.getTenant().getId()))
                .orElseThrow(() -> new NotFoundException("Doctor not found"));

        boolean isDoctor = doctor.getRoles() != null && doctor.getRoles().stream()
                .anyMatch(role -> DOCTOR_ROLE.equals(role.getName()));
        if (!isDoctor) {
            throw new InvalidRequestException("Not a doctor");
        }

        User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new NotFoundException("Current user not found"));

        LocalDate today = LocalDate.now();

        if (queueRepository.existsByPatientIdAndDoctorIdAndQueueDateAndStatusIn(
                patient.getId(), doctor.getId(), today, ACTIVE_STATUSES)) {
            throw new DuplicateQueueEntryException("Patient already in queue for this doctor today");
        }

        int nextQueueNumber = queueRepository.findByDoctorIdAndQueueDateOrderByQueueNumber(doctor.getId(), today)
                .stream()
                .map(QueueEntry::getQueueNumber)
                .filter(java.util.Objects::nonNull)
                .max(Integer::compareTo)
                .orElse(0) + 1;

        QueueEntry entry = QueueEntry.builder()
                .tenant(tenant)
                .patient(patient)
                .doctor(doctor)
                .status(QueueEntry.Status.BOOKED)
                .queueDate(today)
                .queueNumber(nextQueueNumber)
                .build();
        queueRepository.save(entry);

        Visit visit = new Visit();
        visit.setTenant(tenant);
        visit.setPatient(patient);
        visit.setDoctor(doctor);
        visit.setCreatedBy(currentUser);
        visit.setVisitTime(LocalDateTime.now());
        visit.setStatus(Visit.Status.OPEN);
        visit.setDoctorFee(doctor.getDoctorCharge());
        visit.setQueueEntry(entry);
        visitRepository.save(visit);

        return new VisitBookingResponseDto(visit.getId(), entry.getId(), entry.getQueueNumber());
    }
}
