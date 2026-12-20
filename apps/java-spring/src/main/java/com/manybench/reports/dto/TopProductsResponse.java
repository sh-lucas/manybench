package com.manybench.reports.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record TopProductsResponse(
        @JsonProperty("tier") String tier,
        @JsonProperty("limit") int limit,
        @JsonProperty("items") List<TopProductRow> items,
        @JsonProperty("count") int count
) {
}
