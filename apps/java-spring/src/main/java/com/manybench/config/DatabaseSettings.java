package com.manybench.config;

/**
 * Resolved database configuration shared by the DataSource, schema initializer
 * and the few places that need to choose a dialect-specific SQL statement.
 */
public record DatabaseSettings(
        String driver,
        String jdbcUrl,
        String username,
        String password,
        int maxConnections,
        boolean tls
) {
}
