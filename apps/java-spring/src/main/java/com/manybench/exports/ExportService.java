package com.manybench.exports;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;

@Service
public class ExportService {

    private static final String HEADER =
            "order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at";

    private static final String EXPORT_SQL = """
            SELECT
                o.id AS order_id,
                u.email AS user_email,
                u.region AS user_region,
                c.slug AS category_slug,
                p.sku AS product_sku,
                p.name AS product_name,
                o.quantity,
                o.total_cents,
                o.status,
                o.created_at
            FROM orders o
            INNER JOIN users u ON o.user_id = u.id
            INNER JOIN products p ON o.product_id = p.id
            INNER JOIN categories c ON p.category_id = c.id
            ORDER BY o.id ASC
            LIMIT ?
            """;

    private final JdbcTemplate jdbcTemplate;

    public ExportService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void streamOrdersCsv(int limit, OutputStream outputStream) throws IOException {
        BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(outputStream, StandardCharsets.UTF_8),
                64 * 1024);

        writer.write(HEADER);
        writer.write('\n');

        jdbcTemplate.query(EXPORT_SQL, new RowCallbackHandler() {
            @Override
            public void processRow(ResultSet rs) throws SQLException {
                try {
                    Timestamp createdAt = rs.getTimestamp("created_at");
                    writer.write(csv(rs.getString("order_id")));
                    writer.write(',');
                    writer.write(csv(rs.getString("user_email")));
                    writer.write(',');
                    writer.write(csv(rs.getString("user_region")));
                    writer.write(',');
                    writer.write(csv(rs.getString("category_slug")));
                    writer.write(',');
                    writer.write(csv(rs.getString("product_sku")));
                    writer.write(',');
                    writer.write(csv(rs.getString("product_name")));
                    writer.write(',');
                    writer.write(csv(rs.getString("quantity")));
                    writer.write(',');
                    writer.write(csv(rs.getString("total_cents")));
                    writer.write(',');
                    writer.write(csv(rs.getString("status")));
                    writer.write(',');
                    writer.write(csv(createdAt == null ? "" : createdAt.toLocalDateTime().toString()));
                    writer.write('\n');
                } catch (IOException exception) {
                    throw new UncheckedIOException(exception);
                }
            }
        }, limit);

        writer.flush();
    }

    private static String csv(String value) {
        if (value == null) {
            return "";
        }
        boolean needsQuoting = value.indexOf(',') >= 0
                || value.indexOf('"') >= 0
                || value.indexOf('\n') >= 0
                || value.indexOf('\r') >= 0;
        if (!needsQuoting) {
            return value;
        }
        return '"' + value.replace("\"", "\"\"") + '"';
    }
}
