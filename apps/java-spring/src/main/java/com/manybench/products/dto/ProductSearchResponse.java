package com.manybench.products.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record ProductSearchResponse(
        @JsonProperty("items") List<ProductResponse> items,
        @JsonProperty("query") String query,
        @JsonProperty("count") int count
) {
}
