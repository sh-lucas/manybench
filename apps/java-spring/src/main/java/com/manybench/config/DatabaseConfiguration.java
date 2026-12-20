package com.manybench.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@Configuration
public class DatabaseConfiguration {

    @Bean
    public DatabaseSettings databaseSettings(Environment environment) {
        String driver = environment.getProperty("DB_DRIVER", "postgres")
                .trim()
                .toLowerCase(Locale.ROOT);
        if (!driver.equals("postgres") && !driver.equals("mysql")) {
            throw new IllegalStateException(
                    "Unsupported DB_DRIVER '" + driver + "': expected 'postgres' or 'mysql'");
        }

        String databaseUrl = environment.getProperty("DATABASE_URL", "").trim();
        if (databaseUrl.isEmpty()) {
            databaseUrl = driver.equals("mysql")
                    ? "mysql://manybench:manybench@localhost:3306/manybench"
                    : "postgres://manybench:manybench@localhost:5432/manybench?sslmode=disable";
        }

        int maxConnections = parseMaxConnections(environment.getProperty("DB_MAX_CONNS"));
        String rawTls = environment.getProperty("DB_TLS");
        boolean tlsExplicit = rawTls != null && !rawTls.isBlank();
        boolean tls = parseTls(rawTls);

        URI uri = URI.create(databaseUrl);
        String username = "";
        String password = "";
        String userInfo = uri.getUserInfo();
        if (userInfo != null && !userInfo.isEmpty()) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                username = decode(userInfo.substring(0, colon));
                password = decode(userInfo.substring(colon + 1));
            } else {
                username = decode(userInfo);
            }
        }

        String host = uri.getHost() == null || uri.getHost().isEmpty() ? "localhost" : uri.getHost();
        int port = uri.getPort();
        String path = uri.getPath() == null ? "" : uri.getPath();
        String database = path.startsWith("/") ? path.substring(1) : path;
        if (database.isEmpty()) {
            database = "manybench";
        }

        Map<String, String> parameters = parseQuery(uri.getRawQuery());
        boolean effectiveTls;
        String jdbcUrl;
        if (driver.equals("mysql")) {
            StringBuilder url = new StringBuilder("jdbc:mysql://").append(host);
            if (port > 0) {
                url.append(':').append(port);
            }
            url.append('/').append(database);

            if (tlsExplicit) {
                parameters.put("sslMode", tls ? "REQUIRED" : "DISABLED");
            } else {
                parameters.putIfAbsent("sslMode", "DISABLED");
            }
            effectiveTls = !"DISABLED".equalsIgnoreCase(parameters.get("sslMode"));

            parameters.putIfAbsent("allowPublicKeyRetrieval", "true");
            parameters.putIfAbsent("serverTimezone", "UTC");
            parameters.putIfAbsent("characterEncoding", "UTF-8");
            parameters.putIfAbsent("cachePrepStmts", "true");
            parameters.putIfAbsent("prepStmtCacheSize", "250");
            parameters.putIfAbsent("prepStmtCacheSqlLimit", "2048");
            parameters.putIfAbsent("useServerPrepStmts", "true");
            parameters.putIfAbsent("useLocalSessionState", "true");
            parameters.putIfAbsent("cacheResultSetMetadata", "true");
            parameters.putIfAbsent("cacheServerConfiguration", "true");
            parameters.putIfAbsent("elideSetAutoCommits", "true");
            parameters.putIfAbsent("maintainTimeStats", "false");
            if (!parameters.isEmpty()) {
                url.append('?').append(encodeQuery(parameters));
            }
            jdbcUrl = url.toString();
        } else {
            StringBuilder url = new StringBuilder("jdbc:postgresql://").append(host);
            if (port > 0) {
                url.append(':').append(port);
            }
            url.append('/').append(database);

            if (tlsExplicit) {
                parameters.put("sslmode", tls ? "require" : "disable");
            } else {
                parameters.putIfAbsent("sslmode", "disable");
            }
            effectiveTls = !"disable".equalsIgnoreCase(parameters.get("sslmode"));

            parameters.putIfAbsent("prepareThreshold", "1");
            if (!parameters.isEmpty()) {
                url.append('?').append(encodeQuery(parameters));
            }
            jdbcUrl = url.toString();
        }

        return new DatabaseSettings(driver, jdbcUrl, username, password, maxConnections, effectiveTls);
    }

    @Bean
    public DataSource dataSource(DatabaseSettings settings) {
        HikariConfig config = new HikariConfig();
        config.setPoolName("manybench-pool");
        config.setDriverClassName(settings.driver().equals("mysql")
                ? "com.mysql.cj.jdbc.Driver"
                : "org.postgresql.Driver");
        config.setJdbcUrl(settings.jdbcUrl());
        config.setUsername(settings.username());
        config.setPassword(settings.password());
        config.setMaximumPoolSize(settings.maxConnections());
        config.setMinimumIdle(Math.min(4, settings.maxConnections()));
        config.setConnectionTimeout(30_000L);
        config.setIdleTimeout(600_000L);
        config.setMaxLifetime(1_800_000L);
        config.setInitializationFailTimeout(30_000L);
        return new HikariDataSource(config);
    }

    private static int parseMaxConnections(String rawValue) {
        if (rawValue == null || rawValue.isBlank()) {
            return 50;
        }
        try {
            int value = Integer.parseInt(rawValue.trim());
            return Math.max(1, value);
        } catch (NumberFormatException ignored) {
            return 50;
        }
    }

    private static boolean parseTls(String rawValue) {
        if (rawValue == null || rawValue.isBlank()) {
            return false;
        }
        String normalized = rawValue.trim().toLowerCase(Locale.ROOT);
        return normalized.equals("true") || normalized.equals("1") || normalized.equals("yes");
    }

    private static String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> parameters = new LinkedHashMap<>();
        if (rawQuery == null || rawQuery.isBlank()) {
            return parameters;
        }
        for (String part : rawQuery.split("&")) {
            if (part.isBlank()) {
                continue;
            }
            int equals = part.indexOf('=');
            if (equals < 0) {
                parameters.put(decode(part), "");
            } else {
                parameters.put(decode(part.substring(0, equals)), decode(part.substring(equals + 1)));
            }
        }
        return parameters;
    }

    private static String encodeQuery(Map<String, String> parameters) {
        StringBuilder encoded = new StringBuilder();
        for (Map.Entry<String, String> entry : parameters.entrySet()) {
            if (encoded.length() > 0) {
                encoded.append('&');
            }
            encoded.append(URLEncoder.encode(entry.getKey(), StandardCharsets.UTF_8));
            if (!entry.getValue().isEmpty()) {
                encoded.append('=')
                        .append(URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8));
            }
        }
        return encoded.toString();
    }
}
