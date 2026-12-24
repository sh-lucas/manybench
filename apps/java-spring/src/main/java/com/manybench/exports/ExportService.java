package com.manybench.exports;

import com.manybench.config.DatabaseSettings;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.Calendar;
import java.util.TimeZone;

@Service
public class ExportService {

    private static final int POSTGRES_FETCH_SIZE = 1000;
    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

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
    private final boolean isMysql;

    public ExportService(JdbcTemplate jdbcTemplate, DatabaseSettings settings) {
        this.jdbcTemplate = jdbcTemplate;
        this.isMysql = settings.driver().equals("mysql");
    }

    public void streamOrdersCsv(int limit, OutputStream outputStream) throws IOException {
        BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(outputStream, StandardCharsets.UTF_8),
                64 * 1024);

        writer.write(HEADER);
        writer.write('\n');

        try {
            jdbcTemplate.execute((ConnectionCallback<Void>) con -> {
                if (isMysql) {
                    streamFromConnection(con, limit, writer, Integer.MIN_VALUE);
                    return null;
                }

                // pgjdbc requires autoCommit=false for server-side cursor fetching.
                boolean previousAutoCommit = con.getAutoCommit();
                boolean switchedAutoCommit = false;
                try {
                    if (previousAutoCommit) {
                        con.setAutoCommit(false);
                        switchedAutoCommit = true;
                    }
                    streamFromConnection(con, limit, writer, POSTGRES_FETCH_SIZE);
                    if (switchedAutoCommit) {
                        con.commit();
                    }
                } catch (SQLException error) {
                    rollbackQuietly(con, switchedAutoCommit, error);
                    throw error;
                } catch (RuntimeException | Error error) {
                    rollbackQuietly(con, switchedAutoCommit, error);
                    throw error;
                } finally {
                    if (switchedAutoCommit) {
                        try {
                            con.setAutoCommit(true);
                        } catch (SQLException ignored) {
                            // Connection pool resets autoCommit state if needed.
                        }
                    }
                }
                return null;
            });
        } catch (UncheckedIOException exception) {
            throw exception.getCause();
        }

        writer.flush();
    }

    private static void streamFromConnection(
            Connection con,
            int limit,
            BufferedWriter writer,
            int fetchSize) throws SQLException {
        Calendar utcCalendar = Calendar.getInstance(UTC);
        try (PreparedStatement ps = con.prepareStatement(
                EXPORT_SQL,
                ResultSet.TYPE_FORWARD_ONLY,
                ResultSet.CONCUR_READ_ONLY)) {
            ps.setFetchSize(fetchSize);
            ps.setInt(1, limit);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Timestamp createdAt = rs.getTimestamp(10, utcCalendar);
                    writer.write(Long.toString(rs.getLong(1)));
                    writer.write(',');
                    writer.write(csv(rs.getString(2)));
                    writer.write(',');
                    writer.write(csv(rs.getString(3)));
                    writer.write(',');
                    writer.write(csv(rs.getString(4)));
                    writer.write(',');
                    writer.write(csv(rs.getString(5)));
                    writer.write(',');
                    writer.write(csv(rs.getString(6)));
                    writer.write(',');
                    writer.write(Integer.toString(rs.getInt(7)));
                    writer.write(',');
                    writer.write(Integer.toString(rs.getInt(8)));
                    writer.write(',');
                    writer.write(csv(rs.getString(9)));
                    writer.write(',');
                    writer.write(csv(createdAt == null ? "" : createdAt.toInstant().toString()));
                    writer.write('\n');
                }
            } catch (IOException exception) {
                throw new UncheckedIOException(exception);
            }
        }
    }

    private static void rollbackQuietly(Connection con, boolean active, Throwable primary) {
        if (!active) {
            return;
        }
        try {
            con.rollback();
        } catch (SQLException rollbackError) {
            primary.addSuppressed(rollbackError);
        }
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
