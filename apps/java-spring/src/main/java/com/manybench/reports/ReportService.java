package com.manybench.reports;

import com.manybench.config.DatabaseSettings;
import com.manybench.reports.dto.AnalyticsRow;
import com.manybench.reports.dto.ReportRow;
import com.manybench.reports.dto.TopProductRow;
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

    private static final String POSTGRES_ANALYTICS_SQL = """
            SELECT
                c.id AS category_id,
                c.slug AS category_slug,
                c.name AS category_name,
                COUNT(*) AS order_count,
                SUM(o.quantity) AS total_units,
                SUM(o.total_cents) AS total_revenue_cents,
                CAST(ROUND(AVG(o.total_cents)) AS BIGINT) AS avg_order_cents,
                COUNT(DISTINCT o.user_id) AS unique_buyers
            FROM orders o
            INNER JOIN users u ON o.user_id = u.id
            INNER JOIN products p ON o.product_id = p.id
            INNER JOIN categories c ON p.category_id = c.id
            WHERE u.region = ?
              AND o.status = ?
            GROUP BY c.id, c.slug, c.name
            ORDER BY total_revenue_cents DESC, c.id ASC
            LIMIT 10
            """;

    private static final String MYSQL_ANALYTICS_SQL = """
            SELECT
                c.id AS category_id,
                c.slug AS category_slug,
                c.name AS category_name,
                COUNT(*) AS order_count,
                SUM(o.quantity) AS total_units,
                SUM(o.total_cents) AS total_revenue_cents,
                CAST(ROUND(AVG(o.total_cents)) AS SIGNED) AS avg_order_cents,
                COUNT(DISTINCT o.user_id) AS unique_buyers
            FROM orders o
            INNER JOIN users u ON o.user_id = u.id
            INNER JOIN products p ON o.product_id = p.id
            INNER JOIN categories c ON p.category_id = c.id
            WHERE u.region = ?
              AND o.status = ?
            GROUP BY c.id, c.slug, c.name
            ORDER BY total_revenue_cents DESC, c.id ASC
            LIMIT 10
            """;

    private static final String POSTGRES_TOP_PRODUCTS_SQL = """
            WITH product_sales AS (
                SELECT
                    p.id AS product_id,
                    p.sku AS product_sku,
                    p.name AS product_name,
                    c.id AS category_id,
                    c.slug AS category_slug,
                    COUNT(*) AS order_count,
                    SUM(o.quantity) AS total_units,
                    SUM(o.total_cents) AS total_revenue_cents
                FROM orders o
                INNER JOIN users u ON o.user_id = u.id
                INNER JOIN products p ON o.product_id = p.id
                INNER JOIN categories c ON p.category_id = c.id
                WHERE u.tier = ?
                  AND o.status IN ('confirmed', 'shipped')
                GROUP BY p.id, p.sku, p.name, c.id, c.slug
            ),
            ranked AS (
                SELECT
                    product_id, product_sku, product_name, category_id, category_slug,
                    order_count, total_units, total_revenue_cents,
                    RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank,
                    CAST(ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS float8) AS category_share_pct
                FROM product_sales
            )
            SELECT
                product_id, product_sku, product_name, category_id, category_slug,
                order_count, total_units, total_revenue_cents,
                category_rank, category_share_pct
            FROM ranked
            ORDER BY total_revenue_cents DESC, product_id ASC
            LIMIT ?
            """;

    private static final String MYSQL_TOP_PRODUCTS_SQL = """
            WITH product_sales AS (
                SELECT
                    p.id AS product_id,
                    p.sku AS product_sku,
                    p.name AS product_name,
                    c.id AS category_id,
                    c.slug AS category_slug,
                    COUNT(*) AS order_count,
                    SUM(o.quantity) AS total_units,
                    SUM(o.total_cents) AS total_revenue_cents
                FROM orders o
                INNER JOIN users u ON o.user_id = u.id
                INNER JOIN products p ON o.product_id = p.id
                INNER JOIN categories c ON p.category_id = c.id
                WHERE u.tier = ?
                  AND o.status IN ('confirmed', 'shipped')
                GROUP BY p.id, p.sku, p.name, c.id, c.slug
            ),
            ranked AS (
                SELECT
                    product_id, product_sku, product_name, category_id, category_slug,
                    order_count, total_units, total_revenue_cents,
                    RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank,
                    CAST(ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS DOUBLE) AS category_share_pct
                FROM product_sales
            )
            SELECT
                product_id, product_sku, product_name, category_id, category_slug,
                order_count, total_units, total_revenue_cents,
                category_rank, category_share_pct
            FROM ranked
            ORDER BY total_revenue_cents DESC, product_id ASC
            LIMIT ?
            """;

    private final JdbcTemplate jdbcTemplate;
    private final boolean isMysql;

    public ReportService(JdbcTemplate jdbcTemplate, DatabaseSettings settings) {
        this.jdbcTemplate = jdbcTemplate;
        this.isMysql = settings.driver().equals("mysql");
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

    public List<AnalyticsRow> findAnalytics(String region, String status) {
        String sql = isMysql ? MYSQL_ANALYTICS_SQL : POSTGRES_ANALYTICS_SQL;
        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new AnalyticsRow(
                        rs.getLong("category_id"),
                        rs.getString("category_slug"),
                        rs.getString("category_name"),
                        rs.getLong("order_count"),
                        rs.getLong("total_units"),
                        rs.getLong("total_revenue_cents"),
                        rs.getLong("avg_order_cents"),
                        rs.getLong("unique_buyers")
                ),
                region,
                status);
    }

    public List<TopProductRow> findTopProducts(String tier, int limit) {
        String sql = isMysql ? MYSQL_TOP_PRODUCTS_SQL : POSTGRES_TOP_PRODUCTS_SQL;
        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new TopProductRow(
                        rs.getLong("product_id"),
                        rs.getString("product_sku"),
                        rs.getString("product_name"),
                        rs.getLong("category_id"),
                        rs.getString("category_slug"),
                        rs.getLong("order_count"),
                        rs.getLong("total_units"),
                        rs.getLong("total_revenue_cents"),
                        rs.getLong("category_rank"),
                        rs.getDouble("category_share_pct")
                ),
                tier,
                limit);
    }
}
