package com.manybench.reports.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record ReportRow(
        @JsonProperty("order_id") Long orderId,
        @JsonProperty("quantity") Integer quantity,
        @JsonProperty("total_cents") Integer totalCents,
        @JsonProperty("status") String status,
        @JsonProperty("order_created_at") String orderCreatedAt,
        @JsonProperty("user_id") Long userId,
        @JsonProperty("user_name") String userName,
        @JsonProperty("user_region") String userRegion,
        @JsonProperty("product_id") Long productId,
        @JsonProperty("product_sku") String productSku,
        @JsonProperty("product_name") String productName,
        @JsonProperty("product_price_cents") Integer productPriceCents,
        @JsonProperty("category_id") Long categoryId,
        @JsonProperty("category_slug") String categorySlug,
        @JsonProperty("category_name") String categoryName
) {
}
