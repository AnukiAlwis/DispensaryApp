package com.anucode.dispensary.services;

import com.anucode.dispensary.entities.ClinicalTerm;
import com.anucode.dispensary.entities.ClinicalTermSeed;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.repos.ClinicalTermRepository;
import com.anucode.dispensary.repos.ClinicalTermSeedRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClinicalTermSeederTest {

    @Mock ClinicalTermRepository termRepository;
    @Mock ClinicalTermSeedRepository seedRepository;

    ClinicalTermSeeder seeder;
    Tenant tenant;

    @BeforeEach
    void setUp() {
        seeder = new ClinicalTermSeeder(termRepository, seedRepository);
        tenant = new Tenant();
        tenant.setId(UUID.randomUUID());
        tenant.setCode("HMA001");
    }

    @Test
    void starterFilesAreReadWithoutCommentsOrBlankLines() {
        List<String> symptoms = seeder.readStarterTerms(ClinicalTerm.Category.SYMPTOM);
        List<String> diseases = seeder.readStarterTerms(ClinicalTerm.Category.DISEASE);

        assertTrue(symptoms.contains("Headache"));
        assertTrue(diseases.contains("Hypertension"));
        assertTrue(symptoms.stream().noneMatch(w -> w.isBlank() || w.startsWith("#")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void seedsBothListsOnceAndMarksTheTenant() {
        when(seedRepository.existsByTenantId(tenant.getId())).thenReturn(false);
        when(termRepository.findTermKeys(any(), any())).thenReturn(Set.of());

        int added = seeder.seedIfNeeded(tenant);

        int expected = seeder.readStarterTerms(ClinicalTerm.Category.SYMPTOM).size()
                + seeder.readStarterTerms(ClinicalTerm.Category.DISEASE).size();
        assertEquals(expected, added);
        verify(termRepository, times(2)).saveAll(anyList());
        verify(seedRepository).save(any(ClinicalTermSeed.class));
    }

    @Test
    void anAlreadySeededTenantIsNeverSeededAgainSoDeletedWordsStayDeleted() {
        when(seedRepository.existsByTenantId(tenant.getId())).thenReturn(true);

        assertEquals(0, seeder.seedIfNeeded(tenant));
        verify(termRepository, never()).saveAll(anyList());
        verify(seedRepository, never()).save(any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void wordsTheClinicAlreadyHasAreKeptAndNotDuplicated() {
        when(seedRepository.existsByTenantId(tenant.getId())).thenReturn(false);
        when(termRepository.findTermKeys(tenant.getId(), ClinicalTerm.Category.SYMPTOM)).thenReturn(Set.of("headache"));
        when(termRepository.findTermKeys(tenant.getId(), ClinicalTerm.Category.DISEASE)).thenReturn(Set.of());
        ArgumentCaptor<List<ClinicalTerm>> saved = ArgumentCaptor.forClass(List.class);

        seeder.seedIfNeeded(tenant);

        verify(termRepository, times(2)).saveAll(saved.capture());
        List<ClinicalTerm> symptoms = saved.getAllValues().get(0);
        assertTrue(symptoms.stream().noneMatch(t -> t.getTerm().equalsIgnoreCase("Headache")));
        assertTrue(symptoms.stream().allMatch(t -> t.getCategory() == ClinicalTerm.Category.SYMPTOM));
    }
}
