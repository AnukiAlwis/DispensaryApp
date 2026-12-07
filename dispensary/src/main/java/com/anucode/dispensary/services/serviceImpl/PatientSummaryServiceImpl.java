package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.PatientResponseDto;
import com.anucode.dispensary.dtos.PatientSummaryEditDto;
import com.anucode.dispensary.dtos.PatientSummaryUpdateDto;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.PatientSummaryEdit;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.exception.HistorySummaryConflictException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.PatientNotFoundException;
import com.anucode.dispensary.exception.UserNotFoundException;
import com.anucode.dispensary.repos.PatientRepository;
import com.anucode.dispensary.repos.PatientSummaryEditRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.services.PatientDtoAssembler;
import com.anucode.dispensary.services.PatientSummaryService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional
public class PatientSummaryServiceImpl implements PatientSummaryService {

    static final int MAX_PAGE_SIZE = 100;

    private final PatientRepository patientRepository;
    private final UserRepository userRepository;
    private final PatientSummaryEditRepository editRepository;
    private final PatientDtoAssembler assembler;

    public PatientSummaryServiceImpl(PatientRepository patientRepository,
                                     UserRepository userRepository,
                                     PatientSummaryEditRepository editRepository,
                                     PatientDtoAssembler assembler) {
        this.patientRepository = patientRepository;
        this.userRepository = userRepository;
        this.editRepository = editRepository;
        this.assembler = assembler;
    }

    @Override
    public PatientResponseDto updateSummaries(UUID tenantId, UUID currentUserId, UUID patientId, PatientSummaryUpdateDto request) {
        Patient patient = loadPatient(tenantId, patientId);
        User editor = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("Current user not found"));

        // The History Summary version is checked first so a conflict aborts the whole update:
        // nothing (not even an allergy change in the same request) is half-saved.
        if (request.getHistorySummary() != null) {
            checkHistoryVersion(patient, request.getHistorySummaryVersion());
        }

        if (request.getAllergyStatus() != null || request.getAllergies() != null) {
            applyAllergyChange(patient, request.getAllergyStatus(), request.getAllergies(), editor);
        }

        if (request.getSocialSummary() != null) {
            String before = normaliseText(patient.getSocialSummary());
            String after = normaliseText(request.getSocialSummary());
            if (!before.equals(after)) {
                patient.setSocialSummary(after.isEmpty() ? null : request.getSocialSummary());
                patient.setSummariesUpdatedAt(LocalDateTime.now());
                patient.setSummariesUpdatedBy(editor);
            }
        }

        if (request.getHistorySummary() != null) {
            applyHistoryChange(patient, request.getHistorySummary(), editor);
        }

        patientRepository.save(patient);
        return assembler.toFullDto(patient);
    }

    @Override
    public void applyAllergyChange(Patient patient, Patient.AllergyStatus requestedStatus, String requestedAllergies, User editor) {
        Patient.AllergyStatus currentStatus = PatientDtoAssembler.statusOf(patient);
        String currentList = normaliseLines(patient.getAllergies());

        Patient.AllergyStatus status = requestedStatus != null ? requestedStatus : currentStatus;
        String list;
        if (status == Patient.AllergyStatus.HAS_ALLERGIES) {
            list = requestedAllergies != null ? normaliseLines(requestedAllergies) : currentList;
            if (list.isEmpty()) {
                throw new InvalidRequestException("Add at least one allergy, or choose another allergy status");
            }
        } else {
            list = ""; // "no known allergies" and "not yet asked" never keep a list
        }

        String before = allergySnapshot(currentStatus, currentList);
        String after = allergySnapshot(status, list);
        if (before.equals(after)) {
            return; // nothing really changed: no write, no log entry
        }

        patient.setAllergyStatus(status);
        patient.setAllergies(list.isEmpty() ? null : list);
        audit(patient, PatientSummaryEdit.Field.ALLERGIES, before, after, editor);
    }

    @Override
    @Transactional(readOnly = true)
    public PatientSummaryEditDto.PageDto getHistoryEdits(UUID tenantId, UUID patientId, int page, int size) {
        loadPatient(tenantId, patientId); // also enforces tenant isolation
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));

        Page<PatientSummaryEdit> edits = editRepository.findByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(
                tenantId, patientId, PatientSummaryEdit.Field.HISTORY_SUMMARY, PageRequest.of(safePage, safeSize));

        return PatientSummaryEditDto.PageDto.builder()
                .items(edits.getContent().stream()
                        .map(e -> PatientSummaryEditDto.builder()
                                .id(e.getId())
                                .editedByName(e.getEditedByName())
                                .editedAt(e.getEditedAt())
                                .previousValue(e.getPreviousValue())
                                .newValue(e.getNewValue())
                                .build())
                        .toList())
                .total(edits.getTotalElements())
                .page(safePage)
                .size(safeSize)
                .build();
    }

    // ------------------------------------------------------------------ History Summary

    private int storedVersion(Patient patient) {
        return patient.getHistorySummaryVersion() == null ? 0 : patient.getHistorySummaryVersion();
    }

    private void checkHistoryVersion(Patient patient, Integer clientVersion) {
        if (clientVersion == null) {
            throw new InvalidRequestException("historySummaryVersion is required when saving the history summary");
        }
        if (clientVersion != storedVersion(patient)) {
            throw new HistorySummaryConflictException(
                    "The history summary was changed by someone else while you were editing.",
                    assembler.toFullDto(patient));
        }
    }

    private void applyHistoryChange(Patient patient, String requestedText, User editor) {
        String before = normaliseText(patient.getHistorySummary());
        String after = normaliseText(requestedText);
        if (before.equals(after)) {
            return; // an unchanged save leaves no entry, no version bump and no editor stamp
        }

        patient.setHistorySummary(after.isEmpty() ? null : after);
        patient.setHistorySummaryVersion(storedVersion(patient) + 1);
        audit(patient, PatientSummaryEdit.Field.HISTORY_SUMMARY, before, after, editor);
    }

    // ------------------------------------------------------------------ helpers

    private void audit(Patient patient, PatientSummaryEdit.Field field, String before, String after, User editor) {
        editRepository.save(PatientSummaryEdit.builder()
                .tenant(patient.getTenant())
                .patient(patient)
                .field(field)
                .previousValue(before)
                .newValue(after)
                .editedById(editor.getId())
                .editedByName(editor.getFullName()) // snapshot: a later rename does not rewrite history
                .editedAt(LocalDateTime.now())
                .build());
    }

    private Patient loadPatient(UUID tenantId, UUID patientId) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new PatientNotFoundException("Patient not found"));
        // another tenant's patient is reported as not found
        if (!patient.getTenant().getId().equals(tenantId)) {
            throw new PatientNotFoundException("Patient not found");
        }
        return patient;
    }

    /** Line endings unified and trailing whitespace removed, so formatting noise is not an "edit". */
    static String normaliseText(String text) {
        if (text == null) return "";
        return text.replace("\r\n", "\n").replace('\r', '\n').stripTrailing();
    }

    /** One entry per line, trimmed, blanks dropped. */
    static String normaliseLines(String text) {
        if (text == null) return "";
        return Arrays.stream(text.split("\\R"))
                .map(String::trim)
                .filter(line -> !line.isEmpty())
                .collect(Collectors.joining("\n"));
    }

    private static String allergySnapshot(Patient.AllergyStatus status, String list) {
        return list.isEmpty() ? status.name() : status.name() + "\n" + list;
    }
}
