package com.manybench.products.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.PositiveOrZero;

public record ProductUpdateRequest(
        @JsonProperty("name")
        String name,

        @JsonProperty("description")
        String description,

        @JsonProperty("price_cents")
        @PositiveOrZero Integer priceCents,

        @JsonProperty("stock")
        @PositiveOrZero Integer stock,

        @JsonProperty("status")
        String status
) {
}
