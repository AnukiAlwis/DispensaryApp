package com.anucode.dispensary.dtos;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** A saved list plus the draft's new version (list saves advance the same draft version). */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SectionListDto<T> {
    private long version;
    private List<T> items;
}
