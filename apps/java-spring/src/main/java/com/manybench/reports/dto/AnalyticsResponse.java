package com.manybench.reports.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record AnalyticsResponse(
        @JsonProperty("region") String region,
        @JsonProperty("status") String status,
        @JsonProperty("categories") List<AnalyticsRow> categories,
        @JsonProperty("count") int count
) {
}
