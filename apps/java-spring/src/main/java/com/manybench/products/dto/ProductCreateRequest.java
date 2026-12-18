package com.manybench.products.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record ProductCreateRequest(
        @JsonProperty("category_id")
        @NotNull Long categoryId,

        @JsonProperty("sku")
        @NotBlank String sku,

        @JsonProperty("name")
        @NotBlank String name,

        @JsonProperty("description")
        @NotNull String description,

        @JsonProperty("price_cents")
        @NotNull @PositiveOrZero Integer priceCents,

        @JsonProperty("stock")
        @NotNull @PositiveOrZero Integer stock,

        @JsonProperty("status")
        String status
) {
}
