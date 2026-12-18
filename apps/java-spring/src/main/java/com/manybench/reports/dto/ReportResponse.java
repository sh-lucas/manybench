package com.manybench.reports.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record ReportResponse(
        @JsonProperty("items") List<ReportRow> items,
        @JsonProperty("count") int count,
        @JsonProperty("limit") int limit,
        @JsonProperty("offset") int offset
) {
}
