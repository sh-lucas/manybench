package com.manybench.orders;

import com.manybench.config.DatabaseSettings;
import com.manybench.orders.dto.OrderCreateRequest;
import com.manybench.orders.dto.OrderResponse;
import com.manybench.orders.dto.OrderWithIoRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Calendar;
import java.util.Objects;
import java.util.TimeZone;

@Service
public class OrderService {

    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

    private static final String LOCK_PRODUCT_SQL =
            "SELECT price_cents, stock FROM products WHERE id = ? FOR UPDATE";

    private static final String DECREMENT_STOCK_SQL =
            "UPDATE products SET stock = stock - ? WHERE id = ?";

    private static final String POSTGRES_INSERT_ORDER_SQL = """
            INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            RETURNING id, created_at
            """;

    private static final String MYSQL_INSERT_ORDER_SQL = """
            INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """;

    private final JdbcTemplate jdbcTemplate;
    private final boolean isMysql;
    private final TransactionTemplate transactionTemplate;
    private final HttpClient httpClient;
    private final String mockIoUrl;

    public OrderService(
            JdbcTemplate jdbcTemplate,
            DatabaseSettings settings,
            HttpClient httpClient,
            @Value("${MOCK_IO_URL:http://mock-io:8081/authorize}") String mockIoUrl) {
        this.jdbcTemplate = jdbcTemplate;
        this.isMysql = settings.driver().equals("mysql");
        DataSource dataSource = Objects.requireNonNull(
                jdbcTemplate.getDataSource(), "JdbcTemplate has no DataSource");
        this.transactionTemplate = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        this.httpClient = httpClient;
        this.mockIoUrl = mockIoUrl;
    }

    public OrderResponse create(OrderCreateRequest request) {
        int quantity = request.quantity();
        String notes = request.notes() == null ? "" : request.notes();
        try {
            return transactionTemplate.execute(status -> {
                ProductStock product = lockProduct(request.productId());
                ensureStock(product, quantity);

                jdbcTemplate.update(DECREMENT_STOCK_SQL, quantity, request.productId());
                int totalCents = Math.multiplyExact(product.priceCents(), quantity);

                return insertOrder(
                        request.userId(),
                        request.productId(),
                        quantity,
                        totalCents,
                        "confirmed",
                        notes);
            });
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid order reference", exception);
        }
    }

    public OrderResponse createWithIo(OrderWithIoRequest request) {
        int quantity = request.quantity();
        int delayMs = request.delayMs() == null
                ? 25
                : Math.max(0, Math.min(5000, request.delayMs()));
        try {
            return transactionTemplate.execute(status -> {
                ProductStock product = lockProduct(request.productId());
                ensureStock(product, quantity);

                // Execute the stock-only UPDATE immediately so the row lock and write
                // are really held while the external HTTP call is in flight, without
                // touching indexed columns (preserves PostgreSQL HOT updates).
                jdbcTemplate.update(DECREMENT_STOCK_SQL, quantity, request.productId());

                String authCode = authorize(delayMs);
                int totalCents = Math.multiplyExact(product.priceCents(), quantity);

                return insertOrder(
                        request.userId(),
                        request.productId(),
                        quantity,
                        totalCents,
                        "confirmed",
                        "auth:" + authCode);
            });
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid order reference", exception);
        }
    }

    private ProductStock lockProduct(Long productId) {
        ProductStock stock = jdbcTemplate.query(
                LOCK_PRODUCT_SQL,
                (ResultSetExtractor<ProductStock>) rs ->
                        rs.next() ? new ProductStock(rs.getInt(1), rs.getInt(2)) : null,
                productId);
        if (stock == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found");
        }
        return stock;
    }

    private static void ensureStock(ProductStock product, int quantity) {
        if (product.stock() < quantity) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "insufficient stock");
        }
    }

    private OrderResponse insertOrder(
            Long userId,
            Long productId,
            int quantity,
            int totalCents,
            String status,
            String notes) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        Timestamp createdAt = Timestamp.from(now);
        Calendar utc = Calendar.getInstance(UTC);

        if (isMysql) {
            KeyHolder keyHolder = new GeneratedKeyHolder();
            jdbcTemplate.update(
                    con -> {
                        PreparedStatement ps = con.prepareStatement(
                                MYSQL_INSERT_ORDER_SQL,
                                Statement.RETURN_GENERATED_KEYS);
                        ps.setLong(1, userId);
                        ps.setLong(2, productId);
                        ps.setInt(3, quantity);
                        ps.setInt(4, totalCents);
                        ps.setString(5, status);
                        ps.setString(6, notes);
                        ps.setTimestamp(7, createdAt, utc);
                        return ps;
                    },
                    keyHolder);
            Number key = keyHolder.getKey();
            if (key == null) {
                throw new IllegalStateException("order insert returned no generated key");
            }
            return new OrderResponse(
                    key.longValue(),
                    userId,
                    productId,
                    quantity,
                    totalCents,
                    status,
                    notes,
                    now.toString());
        }

        OrderResponse created = jdbcTemplate.query(
                con -> {
                    PreparedStatement ps = con.prepareStatement(POSTGRES_INSERT_ORDER_SQL);
                    ps.setLong(1, userId);
                    ps.setLong(2, productId);
                    ps.setInt(3, quantity);
                    ps.setInt(4, totalCents);
                    ps.setString(5, status);
                    ps.setString(6, notes);
                    ps.setTimestamp(7, createdAt, utc);
                    return ps;
                },
                (ResultSetExtractor<OrderResponse>) rs -> {
                    if (!rs.next()) {
                        return null;
                    }
                    long id = rs.getLong(1);
                    Timestamp returnedCreatedAt = rs.getTimestamp(2, utc);
                    return new OrderResponse(
                            id,
                            userId,
                            productId,
                            quantity,
                            totalCents,
                            status,
                            notes,
                            returnedCreatedAt == null ? now.toString() : returnedCreatedAt.toInstant().toString());
                });
        if (created == null) {
            throw new IllegalStateException("order insert returned no row");
        }
        return created;
    }

    private String authorize(int delayMs) {
        String separator = mockIoUrl.contains("?") ? "&" : "?";
        URI uri = URI.create(mockIoUrl + separator + "delay_ms=" + delayMs);
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "mock IO returned HTTP " + response.statusCode());
            }
            String authCode = extractJsonStringField(response.body(), "auth_code");
            return authCode == null || authCode.isEmpty() ? "unknown" : authCode;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "mock IO call interrupted", exception);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "mock IO call failed", exception);
        }
    }

    private static String extractJsonStringField(String json, String fieldName) {
        if (json == null || json.isEmpty()) {
            return null;
        }
        JsonScanner scanner = new JsonScanner(json);
        scanner.skipWhitespace();
        if (!scanner.consume('{')) {
            return null;
        }
        scanner.skipWhitespace();
        if (scanner.peek('}')) {
            return null;
        }
        while (true) {
            scanner.skipWhitespace();
            String key = scanner.readString();
            if (key == null) {
                return null;
            }
            scanner.skipWhitespace();
            if (!scanner.consume(':')) {
                return null;
            }
            scanner.skipWhitespace();
            if (fieldName.equals(key)) {
                return scanner.peek('"') ? scanner.readString() : null;
            }
            if (!scanner.skipValue()) {
                return null;
            }
            scanner.skipWhitespace();
            if (scanner.consume(',')) {
                continue;
            }
            return null;
        }
    }

    private record ProductStock(int priceCents, int stock) {
    }

    private static final class JsonScanner {
        private final String input;
        private int pos;

        private JsonScanner(String input) {
            this.input = input;
        }

        private void skipWhitespace() {
            while (pos < input.length()) {
                char c = input.charAt(pos);
                if (c == ' ' || c == '\t' || c == '\n' || c == '\r') {
                    pos++;
                } else {
                    break;
                }
            }
        }

        private boolean peek(char expected) {
            return pos < input.length() && input.charAt(pos) == expected;
        }

        private boolean consume(char expected) {
            if (peek(expected)) {
                pos++;
                return true;
            }
            return false;
        }

        private String readString() {
            if (!consume('"')) {
                return null;
            }
            StringBuilder sb = new StringBuilder();
            while (pos < input.length()) {
                char c = input.charAt(pos++);
                if (c == '"') {
                    return sb.toString();
                }
                if (c == '\\') {
                    if (pos >= input.length()) {
                        return null;
                    }
                    char escaped = input.charAt(pos++);
                    switch (escaped) {
                        case '"', '\\', '/' -> sb.append(escaped);
                        case 'b' -> sb.append('\b');
                        case 'f' -> sb.append('\f');
                        case 'n' -> sb.append('\n');
                        case 'r' -> sb.append('\r');
                        case 't' -> sb.append('\t');
                        case 'u' -> {
                            if (pos + 4 > input.length()) {
                                return null;
                            }
                            int codePoint;
                            try {
                                codePoint = Integer.parseInt(input, pos, pos + 4, 16);
                            } catch (NumberFormatException ignored) {
                                return null;
                            }
                            sb.append((char) codePoint);
                            pos += 4;
                        }
                        default -> {
                            return null;
                        }
                    }
                } else {
                    sb.append(c);
                }
            }
            return null;
        }

        private boolean skipValue() {
            skipWhitespace();
            if (pos >= input.length()) {
                return false;
            }
            char c = input.charAt(pos);
            if (c == '"') {
                return readString() != null;
            }
            if (c == '{') {
                pos++;
                skipWhitespace();
                if (consume('}')) {
                    return true;
                }
                while (true) {
                    skipWhitespace();
                    if (readString() == null) {
                        return false;
                    }
                    skipWhitespace();
                    if (!consume(':')) {
                        return false;
                    }
                    if (!skipValue()) {
                        return false;
                    }
                    skipWhitespace();
                    if (consume(',')) {
                        continue;
                    }
                    return consume('}');
                }
            }
            if (c == '[') {
                pos++;
                skipWhitespace();
                if (consume(']')) {
                    return true;
                }
                while (true) {
                    if (!skipValue()) {
                        return false;
                    }
                    skipWhitespace();
                    if (consume(',')) {
                        continue;
                    }
                    return consume(']');
                }
            }
            int start = pos;
            while (pos < input.length()) {
                char ch = input.charAt(pos);
                if (ch == ',' || ch == '}' || ch == ']' || ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r') {
                    break;
                }
                pos++;
            }
            return pos > start;
        }
    }
}
