package com.manybench.orders.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.manybench.orders.Order;

import java.time.ZoneOffset;

public record OrderResponse(
        @JsonProperty("id") Long id,
        @JsonProperty("user_id") Long userId,
        @JsonProperty("product_id") Long productId,
        @JsonProperty("quantity") Integer quantity,
        @JsonProperty("total_cents") Integer totalCents,
        @JsonProperty("status") String status,
        @JsonProperty("notes") String notes,
        @JsonProperty("created_at") String createdAt
) {

    public static OrderResponse from(Order order) {
        return new OrderResponse(
                order.getId(),
                order.getUserId(),
                order.getProductId(),
                order.getQuantity(),
                order.getTotalCents(),
                order.getStatus(),
                order.getNotes(),
                order.getCreatedAt() == null
                        ? null
                        : order.getCreatedAt().toInstant(ZoneOffset.UTC).toString()
        );
    }
}
