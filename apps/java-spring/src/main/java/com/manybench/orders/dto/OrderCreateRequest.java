package com.manybench.orders.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record OrderCreateRequest(
        @JsonProperty("user_id")
        @NotNull Long userId,

        @JsonProperty("product_id")
        @NotNull Long productId,

        @JsonProperty("quantity")
        @NotNull @Min(1) Integer quantity,

        @JsonProperty("notes")
        String notes
) {
}
