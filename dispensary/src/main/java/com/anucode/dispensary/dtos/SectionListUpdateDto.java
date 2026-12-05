package com.anucode.dispensary.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

/** Replace-list save: the full list plus the draft version the client last saw. */
@Data
public class SectionListUpdateDto<T> {
    @NotNull
    private Long version;

    @NotNull
    @Valid
    private List<@Valid T> items;
}
