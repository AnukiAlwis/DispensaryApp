package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.TenantResponseDto;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.exception.NotFoundException;
import com.anucode.dispensary.repos.TenantRepository;
import com.anucode.dispensary.services.serviceImpl.TenantServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;

@ExtendWith(MockitoExtension.class)
class TenantServiceImplTest {

    @Mock TenantRepository tenantRepository;
    @Mock ClinicalTermSeeder clinicalTermSeeder;

    @Test
    void getTenantByIdReturnsOnlyTheRequestedTenantWithoutListingOthers() {
        UUID id = UUID.randomUUID();
        Tenant tenant = new Tenant();
        tenant.setId(id);
        tenant.setName("Himalaya Medical Associates");
        tenant.setCode("HMA001");
        when(tenantRepository.findById(id)).thenReturn(Optional.of(tenant));

        TenantServiceImpl service = new TenantServiceImpl(tenantRepository, clinicalTermSeeder);
        TenantResponseDto dto = service.getTenantById(id);

        assertEquals(id, dto.getId());
        assertEquals("Himalaya Medical Associates", dto.getName());
        assertEquals("HMA001", dto.getCode());
        verify(tenantRepository, never()).findAll();
    }

    @Test
    void getTenantByIdThrowsNotFoundForUnknownTenant() {
        UUID id = UUID.randomUUID();
        when(tenantRepository.findById(id)).thenReturn(Optional.empty());

        TenantServiceImpl service = new TenantServiceImpl(tenantRepository, clinicalTermSeeder);

        assertThrows(NotFoundException.class, () -> service.getTenantById(id));
    }

    @Test
    void createTenantSeedsTheStarterClinicalTerms() {
        when(tenantRepository.existsByName("New Clinic")).thenReturn(false);
        when(tenantRepository.existsByCode("NEW001")).thenReturn(false);
        when(tenantRepository.save(org.mockito.ArgumentMatchers.any(Tenant.class))).thenAnswer(i -> i.getArgument(0));

        TenantServiceImpl service = new TenantServiceImpl(tenantRepository, clinicalTermSeeder);
        Tenant created = service.createTenant("New Clinic", "NEW001");

        verify(clinicalTermSeeder).seedIfNeeded(created);
    }
}
