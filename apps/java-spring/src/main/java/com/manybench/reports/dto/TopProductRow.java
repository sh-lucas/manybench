package com.manybench.reports.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record TopProductRow(
        @JsonProperty("product_id") Long productId,
        @JsonProperty("product_sku") String productSku,
        @JsonProperty("product_name") String productName,
        @JsonProperty("category_id") Long categoryId,
        @JsonProperty("category_slug") String categorySlug,
        @JsonProperty("order_count") Long orderCount,
        @JsonProperty("total_units") Long totalUnits,
        @JsonProperty("total_revenue_cents") Long totalRevenueCents,
        @JsonProperty("category_rank") Long categoryRank,
        @JsonProperty("category_share_pct") Double categorySharePct
) {
}
