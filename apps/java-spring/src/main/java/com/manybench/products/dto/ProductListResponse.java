package com.manybench.products.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record ProductListResponse(
        @JsonProperty("items") List<ProductResponse> items,
        @JsonProperty("limit") int limit,
        @JsonProperty("offset") int offset
) {
}
