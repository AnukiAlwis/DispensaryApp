package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.ClinicalTermBulkResultDto;
import com.anucode.dispensary.dtos.ClinicalTermDto;
import com.anucode.dispensary.entities.ClinicalTerm;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.exception.ClinicalTermAlreadyExistsException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.NotFoundException;
import com.anucode.dispensary.repos.ClinicalTermRepository;
import com.anucode.dispensary.repos.TenantRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.services.serviceImpl.ClinicalTermServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;

import static com.anucode.dispensary.entities.ClinicalTerm.Category.DISEASE;
import static com.anucode.dispensary.entities.ClinicalTerm.Category.SYMPTOM;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClinicalTermServiceImplTest {

    @Mock ClinicalTermRepository termRepository;
    @Mock TenantRepository tenantRepository;
    @Mock UserRepository userRepository;

    ClinicalTermServiceImpl service;
    UUID tenantId = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    Tenant tenant;

    @BeforeEach
    void setUp() {
        service = new ClinicalTermServiceImpl(termRepository, tenantRepository, userRepository);
        tenant = new Tenant();
        tenant.setId(tenantId);
        User doctor = new User();
        doctor.setId(userId);
        doctor.setFullName("Dr. John Doe");
        lenient().when(tenantRepository.findById(tenantId)).thenReturn(Optional.of(tenant));
        lenient().when(userRepository.findById(userId)).thenReturn(Optional.of(doctor));
        lenient().when(termRepository.save(any(ClinicalTerm.class))).thenAnswer(i -> i.getArgument(0));
        lenient().when(termRepository.saveAll(anyList())).thenAnswer(i -> i.getArgument(0));
    }

    private ClinicalTerm term(ClinicalTerm.Category category, String word) {
        return ClinicalTerm.builder().id(UUID.randomUUID()).tenant(tenant).category(category)
                .term(word).termKey(ClinicalTerm.keyOf(word)).build();
    }

    @Test
    void addTrimsTheWordAndRecordsTheAuthor() {
        ClinicalTermDto dto = service.add(tenantId, userId, SYMPTOM, "  Night sweats ");

        assertEquals("Night sweats", dto.getTerm());
        assertEquals(SYMPTOM, dto.getCategory());
        assertEquals("Dr. John Doe", dto.getCreatedByName());
        verify(termRepository).existsByTenantIdAndCategoryAndTermKey(tenantId, SYMPTOM, "night sweats");
    }

    @Test
    void addRejectsADuplicateIgnoringCaseAndSpaces() {
        when(termRepository.existsByTenantIdAndCategoryAndTermKey(tenantId, SYMPTOM, "headache")).thenReturn(true);

        ClinicalTermAlreadyExistsException ex = assertThrows(ClinicalTermAlreadyExistsException.class,
                () -> service.add(tenantId, userId, SYMPTOM, "headache "));
        assertTrue(ex.getMessage().contains("already in the list"));
        verify(termRepository, never()).save(any());
    }

    @Test
    void theSameWordMayBeInBothLists() {
        lenient().when(termRepository.existsByTenantIdAndCategoryAndTermKey(tenantId, DISEASE, "migraine")).thenReturn(true);

        ClinicalTermDto dto = service.add(tenantId, userId, SYMPTOM, "Migraine");

        assertEquals("Migraine", dto.getTerm());
    }

    @Test
    void addRejectsBlankAndTooLongWords() {
        assertThrows(InvalidRequestException.class, () -> service.add(tenantId, userId, SYMPTOM, "   "));
        assertThrows(InvalidRequestException.class, () -> service.add(tenantId, userId, SYMPTOM, "x".repeat(256)));
    }

    @Test
    void bulkAddSkipsBlankDuplicateRepeatedAndTooLongLines() {
        when(termRepository.findTermKeys(tenantId, SYMPTOM)).thenReturn(Set.of("headache"));
        String tooLong = "y".repeat(256);

        ClinicalTermBulkResultDto result = service.addAll(tenantId, userId, SYMPTOM,
                List.of("Fever", "Cough", "", "fever", "Headache", tooLong));

        assertEquals(List.of("Cough", "Fever"), result.getAdded().stream().map(ClinicalTermDto::getTerm).toList());
        assertEquals(4, result.getSkippedCount());
        assertEquals(List.of("fever", "Headache", tooLong), result.getSkipped());
    }

    @Test
    void updateChangesTheWordAndRecordsWhoChangedIt() {
        ClinicalTerm existing = term(DISEASE, "Diabetis");
        when(termRepository.findByIdAndTenantId(existing.getId(), tenantId)).thenReturn(Optional.of(existing));

        ClinicalTermDto dto = service.update(tenantId, userId, existing.getId(), "Diabetes mellitus");

        assertEquals("Diabetes mellitus", dto.getTerm());
        assertEquals("diabetes mellitus", existing.getTermKey());
        assertEquals("Dr. John Doe", dto.getUpdatedByName());
        assertNotNull(dto.getUpdatedAt());
    }

    @Test
    void updateToAnotherExistingWordIsRejected() {
        ClinicalTerm existing = term(SYMPTOM, "Fevr");
        when(termRepository.findByIdAndTenantId(existing.getId(), tenantId)).thenReturn(Optional.of(existing));
        when(termRepository.existsByTenantIdAndCategoryAndTermKey(tenantId, SYMPTOM, "fever")).thenReturn(true);

        assertThrows(ClinicalTermAlreadyExistsException.class,
                () -> service.update(tenantId, userId, existing.getId(), "Fever"));
    }

    @Test
    void updateMayChangeOnlyTheCaseOfTheSameWord() {
        ClinicalTerm existing = term(DISEASE, "copd");
        when(termRepository.findByIdAndTenantId(existing.getId(), tenantId)).thenReturn(Optional.of(existing));

        ClinicalTermDto dto = service.update(tenantId, userId, existing.getId(), "COPD");

        assertEquals("COPD", dto.getTerm());
        verify(termRepository, never()).existsByTenantIdAndCategoryAndTermKey(any(), any(), any());
    }

    @Test
    void anotherTenantsWordIsNotFoundForUpdateOrDelete() {
        UUID foreignId = UUID.randomUUID();
        when(termRepository.findByIdAndTenantId(foreignId, tenantId)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class, () -> service.update(tenantId, userId, foreignId, "Anything"));
        assertThrows(NotFoundException.class, () -> service.delete(tenantId, foreignId));
        verify(termRepository, never()).delete(any());
    }

    @Test
    void deleteRemovesTheWord() {
        ClinicalTerm existing = term(SYMPTOM, "Night sweats");
        when(termRepository.findByIdAndTenantId(existing.getId(), tenantId)).thenReturn(Optional.of(existing));

        service.delete(tenantId, existing.getId());

        verify(termRepository).delete(existing);
    }

    @Test
    void listCanBeLimitedToOneCategory() {
        when(termRepository.findByTenantIdAndCategoryOrderByTermAsc(tenantId, DISEASE))
                .thenReturn(List.of(term(DISEASE, "Asthma")));

        assertEquals(List.of("Asthma"), service.list(tenantId, DISEASE).stream().map(ClinicalTermDto::getTerm).toList());
        verify(termRepository, never()).findByTenantIdOrderByTermAsc(any());
    }
}
