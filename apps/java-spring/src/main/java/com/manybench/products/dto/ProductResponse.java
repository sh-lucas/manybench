package com.manybench.products.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.manybench.products.Product;

import java.time.ZoneOffset;

public record ProductResponse(
        @JsonProperty("id") Long id,
        @JsonProperty("category_id") Long categoryId,
        @JsonProperty("sku") String sku,
        @JsonProperty("name") String name,
        @JsonProperty("description") String description,
        @JsonProperty("price_cents") Integer priceCents,
        @JsonProperty("stock") Integer stock,
        @JsonProperty("status") String status,
        @JsonProperty("created_at") String createdAt
) {

    public static ProductResponse from(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getCategoryId(),
                product.getSku(),
                product.getName(),
                product.getDescription(),
                product.getPriceCents(),
                product.getStock(),
                product.getStatus(),
                product.getCreatedAt() == null
                        ? null
                        : product.getCreatedAt().toInstant(ZoneOffset.UTC).toString()
        );
    }
}
