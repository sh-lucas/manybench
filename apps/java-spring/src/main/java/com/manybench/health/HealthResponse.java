package com.manybench.health;

import com.fasterxml.jackson.annotation.JsonProperty;

public record HealthResponse(
        @JsonProperty("status") String status,
        @JsonProperty("stack") String stack,
        @JsonProperty("db") String db
) {
}
