package com.manybench.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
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
        String rawUserInfo = uri.getRawUserInfo();
        if (rawUserInfo != null && !rawUserInfo.isEmpty()) {
            int colon = rawUserInfo.indexOf(':');
            if (colon >= 0) {
                username = percentDecode(rawUserInfo.substring(0, colon));
                password = percentDecode(rawUserInfo.substring(colon + 1));
            } else {
                username = percentDecode(rawUserInfo);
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

            String existingSslMode = removeIgnoreCase(parameters, "sslMode");
            if (tlsExplicit) {
                removeIgnoreCase(parameters, "useSSL");
                parameters.put("sslMode", tls ? "REQUIRED" : "DISABLED");
            } else if (existingSslMode != null && !existingSslMode.isBlank()) {
                parameters.put("sslMode", existingSslMode);
            } else {
                parameters.put("sslMode", "DISABLED");
            }
            effectiveTls = !"DISABLED".equalsIgnoreCase(parameters.get("sslMode"));

            putIfAbsentIgnoreCase(parameters, "allowPublicKeyRetrieval", "true");
            if (!containsKeyIgnoreCase(parameters, "connectionTimeZone")
                    && !containsKeyIgnoreCase(parameters, "serverTimezone")) {
                parameters.put("connectionTimeZone", "UTC");
                putIfAbsentIgnoreCase(parameters, "forceConnectionTimeZoneToSession", "true");
            }
            putIfAbsentIgnoreCase(parameters, "characterEncoding", "UTF-8");
            putIfAbsentIgnoreCase(parameters, "cachePrepStmts", "true");
            putIfAbsentIgnoreCase(parameters, "prepStmtCacheSize", "250");
            putIfAbsentIgnoreCase(parameters, "prepStmtCacheSqlLimit", "2048");
            putIfAbsentIgnoreCase(parameters, "useServerPrepStmts", "true");
            putIfAbsentIgnoreCase(parameters, "useLocalSessionState", "true");
            putIfAbsentIgnoreCase(parameters, "cacheResultSetMetadata", "true");
            putIfAbsentIgnoreCase(parameters, "cacheServerConfiguration", "true");
            putIfAbsentIgnoreCase(parameters, "elideSetAutoCommits", "true");
            putIfAbsentIgnoreCase(parameters, "maintainTimeStats", "false");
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

            String existingSslMode = removeIgnoreCase(parameters, "sslmode");
            if (tlsExplicit) {
                parameters.put("sslmode", tls ? "require" : "disable");
            } else if (existingSslMode != null && !existingSslMode.isBlank()) {
                parameters.put("sslmode", existingSslMode);
            } else {
                parameters.put("sslmode", "disable");
            }
            effectiveTls = !"disable".equalsIgnoreCase(parameters.get("sslmode"));

            putIfAbsentIgnoreCase(parameters, "prepareThreshold", "1");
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
        config.setMinimumIdle(settings.maxConnections());
        config.setConnectionTimeout(30_000L);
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

    private static String percentDecode(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        if (value.indexOf('%') < 0) {
            return value;
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream(value.length());
        for (int i = 0; i < value.length(); ) {
            char c = value.charAt(i);
            if (c == '%' && i + 2 < value.length()) {
                int hi = Character.digit(value.charAt(i + 1), 16);
                int lo = Character.digit(value.charAt(i + 2), 16);
                if (hi >= 0 && lo >= 0) {
                    out.write((hi << 4) | lo);
                    i += 3;
                    continue;
                }
            }
            if (c < 0x80) {
                out.write(c);
                i++;
            } else {
                int cp = value.codePointAt(i);
                byte[] bytes = new String(Character.toChars(cp)).getBytes(StandardCharsets.UTF_8);
                out.write(bytes, 0, bytes.length);
                i += Character.charCount(cp);
            }
        }
        return out.toString(StandardCharsets.UTF_8);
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
                parameters.put(percentDecode(part), "");
            } else {
                parameters.put(
                        percentDecode(part.substring(0, equals)),
                        percentDecode(part.substring(equals + 1)));
            }
        }
        return parameters;
    }

    private static String removeIgnoreCase(Map<String, String> parameters, String targetKey) {
        String lastValue = null;
        Iterator<Map.Entry<String, String>> it = parameters.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, String> entry = it.next();
            if (entry.getKey().equalsIgnoreCase(targetKey)) {
                lastValue = entry.getValue();
                it.remove();
            }
        }
        return lastValue;
    }

    private static boolean containsKeyIgnoreCase(Map<String, String> parameters, String key) {
        for (String existingKey : parameters.keySet()) {
            if (existingKey.equalsIgnoreCase(key)) {
                return true;
            }
        }
        return false;
    }

    private static void putIfAbsentIgnoreCase(Map<String, String> parameters, String key, String value) {
        if (!containsKeyIgnoreCase(parameters, key)) {
            parameters.put(key, value);
        }
    }

    private static String encodeQuery(Map<String, String> parameters) {
        StringBuilder encoded = new StringBuilder();
        for (Map.Entry<String, String> entry : parameters.entrySet()) {
            if (encoded.length() > 0) {
                encoded.append('&');
            }
            encoded.append(percentEncode(entry.getKey()));
            if (!entry.getValue().isEmpty()) {
                encoded.append('=').append(percentEncode(entry.getValue()));
            }
        }
        return encoded.toString();
    }

    private static String percentEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
