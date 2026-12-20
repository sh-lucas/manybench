package com.manybench.reports.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record AnalyticsRow(
        @JsonProperty("category_id") Long categoryId,
        @JsonProperty("category_slug") String categorySlug,
        @JsonProperty("category_name") String categoryName,
        @JsonProperty("order_count") Long orderCount,
        @JsonProperty("total_units") Long totalUnits,
        @JsonProperty("total_revenue_cents") Long totalRevenueCents,
        @JsonProperty("avg_order_cents") Long avgOrderCents,
        @JsonProperty("unique_buyers") Long uniqueBuyers
) {
}
