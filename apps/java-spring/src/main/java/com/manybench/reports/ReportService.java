package com.manybench.reports;

import com.manybench.reports.dto.ReportRow;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.util.List;

@Service
public class ReportService {

    private static final String REPORT_SQL = """
            SELECT
                o.id AS order_id,
                o.quantity,
                o.total_cents,
                o.status,
                o.created_at AS order_created_at,
                u.id AS user_id,
                u.name AS user_name,
                u.region AS user_region,
                p.id AS product_id,
                p.sku AS product_sku,
                p.name AS product_name,
                p.price_cents AS product_price_cents,
                c.id AS category_id,
                c.slug AS category_slug,
                c.name AS category_name
            FROM orders o
            INNER JOIN users u ON o.user_id = u.id
            INNER JOIN products p ON o.product_id = p.id
            INNER JOIN categories c ON p.category_id = c.id
            WHERE u.region = ?
              AND c.slug = ?
              AND o.status = ?
            ORDER BY p.price_cents DESC, o.created_at DESC
            LIMIT ? OFFSET ?
            """;

    private final JdbcTemplate jdbcTemplate;

    public ReportService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<ReportRow> findOrders(
            String region,
            String categorySlug,
            String status,
            int limit,
            int offset) {
        return jdbcTemplate.query(
                REPORT_SQL,
                (rs, rowNum) -> {
                    Timestamp createdAt = rs.getTimestamp("order_created_at");
                    return new ReportRow(
                            rs.getLong("order_id"),
                            rs.getInt("quantity"),
                            rs.getInt("total_cents"),
                            rs.getString("status"),
                            createdAt == null ? null : createdAt.toLocalDateTime().toString(),
                            rs.getLong("user_id"),
                            rs.getString("user_name"),
                            rs.getString("user_region"),
                            rs.getLong("product_id"),
                            rs.getString("product_sku"),
                            rs.getString("product_name"),
                            rs.getInt("product_price_cents"),
                            rs.getLong("category_id"),
                            rs.getString("category_slug"),
                            rs.getString("category_name")
                    );
                },
                region,
                categorySlug,
                status,
                limit,
                offset);
    }
}
