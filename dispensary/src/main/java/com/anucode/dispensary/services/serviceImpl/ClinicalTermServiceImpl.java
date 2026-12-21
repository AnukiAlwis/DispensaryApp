package com.anucode.dispensary.services.serviceImpl;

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
import com.anucode.dispensary.services.ClinicalTermService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ClinicalTermServiceImpl implements ClinicalTermService {

    static final int MAX_LENGTH = 255;

    private final ClinicalTermRepository termRepository;
    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;

    @Override
    @Transactional(readOnly = true)
    public List<ClinicalTermDto> list(UUID tenantId, ClinicalTerm.Category category) {
        List<ClinicalTerm> terms = category == null
                ? termRepository.findByTenantIdOrderByTermAsc(tenantId)
                : termRepository.findByTenantIdAndCategoryOrderByTermAsc(tenantId, category);
        return terms.stream().map(ClinicalTermDto::from).toList();
    }

    @Override
    @Transactional
    public ClinicalTermDto add(UUID tenantId, UUID userId, ClinicalTerm.Category category, String term) {
        String word = clean(term);
        if (termRepository.existsByTenantIdAndCategoryAndTermKey(tenantId, category, ClinicalTerm.keyOf(word))) {
            throw new ClinicalTermAlreadyExistsException(word);
        }
        Author author = author(userId);
        ClinicalTerm saved = termRepository.save(ClinicalTerm.builder()
                .tenant(tenant(tenantId))
                .category(category)
                .term(word)
                .termKey(ClinicalTerm.keyOf(word))
                .createdById(author.id())
                .createdByName(author.name())
                .build());
        return ClinicalTermDto.from(saved);
    }

    @Override
    @Transactional
    public ClinicalTermBulkResultDto addAll(UUID tenantId, UUID userId, ClinicalTerm.Category category, List<String> terms) {
        Set<String> known = new HashSet<>(termRepository.findTermKeys(tenantId, category));
        Author author = author(userId);
        Tenant tenant = tenant(tenantId);

        List<ClinicalTerm> toSave = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        int skippedCount = 0;
        for (String line : terms == null ? List.<String>of() : terms) {
            String word = line == null ? "" : line.strip();
            if (word.isEmpty()) {
                skippedCount++;
                continue;
            }
            if (word.length() > MAX_LENGTH || !known.add(ClinicalTerm.keyOf(word))) {
                skippedCount++;
                skipped.add(word);
                continue;
            }
            toSave.add(ClinicalTerm.builder()
                    .tenant(tenant)
                    .category(category)
                    .term(word)
                    .termKey(ClinicalTerm.keyOf(word))
                    .createdById(author.id())
                    .createdByName(author.name())
                    .build());
        }
        List<ClinicalTermDto> added = termRepository.saveAll(toSave).stream()
                .map(ClinicalTermDto::from)
                .sorted(Comparator.comparing(ClinicalTermDto::getTerm, String.CASE_INSENSITIVE_ORDER))
                .toList();
        return ClinicalTermBulkResultDto.builder().added(added).skippedCount(skippedCount).skipped(skipped).build();
    }

    @Override
    @Transactional
    public ClinicalTermDto update(UUID tenantId, UUID userId, UUID termId, String term) {
        ClinicalTerm existing = find(tenantId, termId);
        String word = clean(term);
        String key = ClinicalTerm.keyOf(word);
        // Changing only the case of the same word is allowed; matching another word is not.
        if (!key.equals(existing.getTermKey())
                && termRepository.existsByTenantIdAndCategoryAndTermKey(tenantId, existing.getCategory(), key)) {
            throw new ClinicalTermAlreadyExistsException(word);
        }
        if (word.equals(existing.getTerm())) return ClinicalTermDto.from(existing);

        Author author = author(userId);
        existing.setTerm(word);
        existing.setTermKey(key);
        existing.setUpdatedById(author.id());
        existing.setUpdatedByName(author.name());
        existing.setUpdatedAt(LocalDateTime.now());
        return ClinicalTermDto.from(termRepository.save(existing));
    }

    @Override
    @Transactional
    public void delete(UUID tenantId, UUID termId) {
        termRepository.delete(find(tenantId, termId));
    }

    // ---- helpers

    private ClinicalTerm find(UUID tenantId, UUID termId) {
        // Another tenant's term looks exactly like a missing one.
        return termRepository.findByIdAndTenantId(termId, tenantId)
                .orElseThrow(() -> new NotFoundException("Word not found"));
    }

    private String clean(String term) {
        String word = term == null ? "" : term.strip();
        if (word.isEmpty()) throw new InvalidRequestException("Word is required");
        if (word.length() > MAX_LENGTH) throw new InvalidRequestException("Word must be at most 255 characters");
        return word;
    }

    private Tenant tenant(UUID tenantId) {
        return tenantRepository.findById(tenantId).orElseThrow(() -> new NotFoundException("Tenant not found"));
    }

    private Author author(UUID userId) {
        if (userId == null) return new Author(null, null);
        String name = userRepository.findById(userId).map(User::getFullName).orElse(null);
        return new Author(userId, name);
    }

    private record Author(UUID id, String name) {}
}
