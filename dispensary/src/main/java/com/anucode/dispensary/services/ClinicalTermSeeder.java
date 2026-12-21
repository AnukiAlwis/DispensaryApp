package com.anucode.dispensary.services;

import com.anucode.dispensary.entities.ClinicalTerm;
import com.anucode.dispensary.entities.ClinicalTermSeed;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.repos.ClinicalTermRepository;
import com.anucode.dispensary.repos.ClinicalTermSeedRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * Gives a tenant the starter Symptoms and Diseases lists exactly once. The lists live in
 * {@code resources/clinical-terms/*.txt} so the approved list can be swapped without code changes.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ClinicalTermSeeder {

    static final Map<ClinicalTerm.Category, String> STARTER_FILES = Map.of(
            ClinicalTerm.Category.SYMPTOM, "clinical-terms/symptoms.txt",
            ClinicalTerm.Category.DISEASE, "clinical-terms/diseases.txt");

    private final ClinicalTermRepository termRepository;
    private final ClinicalTermSeedRepository seedRepository;

    /** Seeds the tenant unless it was seeded before. Returns the number of words added. */
    @Transactional
    public int seedIfNeeded(Tenant tenant) {
        if (seedRepository.existsByTenantId(tenant.getId())) return 0;

        int added = 0;
        for (ClinicalTerm.Category category : ClinicalTerm.Category.values()) {
            Set<String> existing = new HashSet<>(termRepository.findTermKeys(tenant.getId(), category));
            List<ClinicalTerm> toSave = new ArrayList<>();
            for (String word : readStarterTerms(category)) {
                if (existing.add(ClinicalTerm.keyOf(word))) {
                    toSave.add(ClinicalTerm.builder().tenant(tenant).category(category).term(word).build());
                }
            }
            termRepository.saveAll(toSave);
            added += toSave.size();
        }
        seedRepository.save(ClinicalTermSeed.builder().tenant(tenant).build());
        log.info("Seeded {} starter clinical terms for tenant {}", added, tenant.getCode());
        return added;
    }

    /** Starter words for a category: trimmed, blank lines and '#' comments skipped, at most 255 characters. */
    public List<String> readStarterTerms(ClinicalTerm.Category category) {
        ClassPathResource resource = new ClassPathResource(STARTER_FILES.get(category));
        if (!resource.exists()) {
            log.warn("Starter clinical-term file {} not found", STARTER_FILES.get(category));
            return List.of();
        }
        List<String> words = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String word = line.strip();
                if (word.startsWith("\uFEFF")) word = word.substring(1).strip(); // BOM from spreadsheet exports
                if (word.isEmpty() || word.startsWith("#") || word.length() > 255) continue;
                words.add(word);
            }
        } catch (IOException e) {
            log.error("Could not read starter clinical-term file {}", STARTER_FILES.get(category), e);
        }
        return words;
    }
}
