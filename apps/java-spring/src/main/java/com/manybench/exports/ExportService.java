package com.manybench.exports;

import com.manybench.config.DatabaseSettings;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Timestamp;

@Service
public class ExportService {

    private static final int POSTGRES_FETCH_SIZE = 1000;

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
    private final TransactionTemplate readOnlyTransaction;

    public ExportService(
            JdbcTemplate jdbcTemplate,
            DatabaseSettings settings,
            PlatformTransactionManager transactionManager) {
        this.jdbcTemplate = jdbcTemplate;
        this.isMysql = settings.driver().equals("mysql");
        this.readOnlyTransaction = new TransactionTemplate(transactionManager);
        this.readOnlyTransaction.setReadOnly(true);
    }

    public void streamOrdersCsv(int limit, OutputStream outputStream) throws IOException {
        BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(outputStream, StandardCharsets.UTF_8),
                64 * 1024);

        writer.write(HEADER);
        writer.write('\n');

        try {
            if (isMysql) {
                streamRows(limit, writer, true);
            } else {
                // pgjdbc requires autoCommit=false for server-side cursor fetching.
                readOnlyTransaction.executeWithoutResult(status -> streamRows(limit, writer, false));
            }
        } catch (UncheckedIOException exception) {
            throw exception.getCause();
        }

        writer.flush();
    }

    private void streamRows(int limit, BufferedWriter writer, boolean mysqlStreaming) {
        jdbcTemplate.query(
                con -> {
                    PreparedStatement ps = con.prepareStatement(
                            EXPORT_SQL,
                            ResultSet.TYPE_FORWARD_ONLY,
                            ResultSet.CONCUR_READ_ONLY);
                    ps.setFetchSize(mysqlStreaming ? Integer.MIN_VALUE : POSTGRES_FETCH_SIZE);
                    ps.setInt(1, limit);
                    return ps;
                },
                (ResultSetExtractor<Void>) rs -> {
                    try {
                        while (rs.next()) {
                            Timestamp createdAt = rs.getTimestamp(10);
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
                            writer.write(csv(createdAt == null ? "" : createdAt.toLocalDateTime().toString()));
                            writer.write('\n');
                        }
                    } catch (IOException exception) {
                        throw new UncheckedIOException(exception);
                    }
                    return null;
                });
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
