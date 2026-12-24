package com.manybench.products;

import com.manybench.config.DatabaseSettings;
import com.manybench.products.dto.ProductCreateRequest;
import com.manybench.products.dto.ProductResponse;
import com.manybench.products.dto.ProductUpdateRequest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

@Service
public class ProductService {

    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

    private static final String SELECT_BY_ID_SQL = """
            SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at
            FROM products
            WHERE id = ?
            """;

    private static final String LIST_SQL = """
            SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at
            FROM products
            ORDER BY id ASC
            LIMIT ? OFFSET ?
            """;

    private static final String POSTGRES_INSERT_SQL = """
            INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            RETURNING id, created_at
            """;

    private static final String MYSQL_INSERT_SQL = """
            INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """;

    private static final String POSTGRES_UPDATE_SQL = """
            UPDATE products
            SET name = COALESCE(?, name),
                description = COALESCE(?, description),
                price_cents = COALESCE(?, price_cents),
                stock = COALESCE(?, stock),
                status = COALESCE(?, status)
            WHERE id = ?
            RETURNING id, category_id, sku, name, description, price_cents, stock, status, created_at
            """;

    private static final String MYSQL_UPDATE_SQL = """
            UPDATE products
            SET name = COALESCE(?, name),
                description = COALESCE(?, description),
                price_cents = COALESCE(?, price_cents),
                stock = COALESCE(?, stock),
                status = COALESCE(?, status)
            WHERE id = ?
            """;

    private static final String DELETE_SQL = "DELETE FROM products WHERE id = ?";

    private static final String POSTGRES_SEARCH_SQL = """
            SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at
            FROM products, plainto_tsquery('english', ?) AS tsq
            WHERE search_tsv @@ tsq
            ORDER BY ts_rank(search_tsv, tsq) DESC
            LIMIT ?
            """;

    private static final String MYSQL_SEARCH_SQL = """
            SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at
            FROM products
            WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE)
            LIMIT ?
            """;

    private final JdbcTemplate jdbcTemplate;
    private final boolean isMysql;

    public ProductService(JdbcTemplate jdbcTemplate, DatabaseSettings settings) {
        this.jdbcTemplate = jdbcTemplate;
        this.isMysql = settings.driver().equals("mysql");
    }

    public ProductResponse getById(Long id) {
        Calendar utc = Calendar.getInstance(UTC);
        ProductResponse product = jdbcTemplate.query(
                SELECT_BY_ID_SQL,
                (ResultSetExtractor<ProductResponse>) rs -> rs.next() ? mapRow(rs, utc) : null,
                id);
        if (product == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found");
        }
        return product;
    }

    public List<ProductResponse> list(int limit, int offset) {
        Calendar utc = Calendar.getInstance(UTC);
        List<ProductResponse> items = jdbcTemplate.query(
                LIST_SQL,
                (ResultSetExtractor<List<ProductResponse>>) rs -> {
                    List<ProductResponse> rows = new ArrayList<>();
                    while (rs.next()) {
                        rows.add(mapRow(rs, utc));
                    }
                    return rows;
                },
                limit,
                offset);
        return items == null ? List.of() : items;
    }

    public ProductResponse create(ProductCreateRequest request) {
        String status = request.status() == null || request.status().isBlank()
                ? "active"
                : request.status();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        Timestamp createdAt = Timestamp.from(now);
        Calendar utc = Calendar.getInstance(UTC);

        try {
            if (isMysql) {
                KeyHolder keyHolder = new GeneratedKeyHolder();
                jdbcTemplate.update(
                        con -> {
                            PreparedStatement ps = con.prepareStatement(
                                    MYSQL_INSERT_SQL,
                                    Statement.RETURN_GENERATED_KEYS);
                            bindCreateParams(ps, request, status, createdAt, utc);
                            return ps;
                        },
                        keyHolder);
                Number key = keyHolder.getKey();
                if (key == null) {
                    throw new IllegalStateException("product insert returned no generated key");
                }
                return new ProductResponse(
                        key.longValue(),
                        request.categoryId(),
                        request.sku(),
                        request.name(),
                        request.description(),
                        request.priceCents(),
                        request.stock(),
                        status,
                        now.toString());
            }

            ProductResponse created = jdbcTemplate.query(
                    con -> {
                        PreparedStatement ps = con.prepareStatement(POSTGRES_INSERT_SQL);
                        bindCreateParams(ps, request, status, createdAt, utc);
                        return ps;
                    },
                    (ResultSetExtractor<ProductResponse>) rs -> {
                        if (!rs.next()) {
                            return null;
                        }
                        long id = rs.getLong(1);
                        Timestamp returnedCreatedAt = rs.getTimestamp(2, utc);
                        return new ProductResponse(
                                id,
                                request.categoryId(),
                                request.sku(),
                                request.name(),
                                request.description(),
                                request.priceCents(),
                                request.stock(),
                                status,
                                returnedCreatedAt == null ? now.toString() : returnedCreatedAt.toInstant().toString());
                    });
            if (created == null) {
                throw new IllegalStateException("product insert returned no row");
            }
            return created;
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "duplicate product sku", exception);
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid product data", exception);
        }
    }

    public ProductResponse update(Long id, ProductUpdateRequest request) {
        Calendar utc = Calendar.getInstance(UTC);
        try {
            if (isMysql) {
                int updated = jdbcTemplate.update((PreparedStatementCreator) con -> {
                    PreparedStatement ps = con.prepareStatement(MYSQL_UPDATE_SQL);
                    bindUpdateParams(ps, request, id);
                    return ps;
                });
                if (updated == 0) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found");
                }
                return getById(id);
            }

            ProductResponse updated = jdbcTemplate.query(
                    con -> {
                        PreparedStatement ps = con.prepareStatement(POSTGRES_UPDATE_SQL);
                        bindUpdateParams(ps, request, id);
                        return ps;
                    },
                    (ResultSetExtractor<ProductResponse>) rs -> rs.next() ? mapRow(rs, utc) : null);
            if (updated == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found");
            }
            return updated;
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "duplicate product constraint", exception);
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid product update", exception);
        }
    }

    public void delete(Long id) {
        try {
            int deleted = jdbcTemplate.update(DELETE_SQL, id);
            if (deleted == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found");
            }
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "product is referenced by existing orders", exception);
        }
    }

    public List<ProductResponse> search(String q, int limit) {
        if (q == null || q.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "q is required");
        }

        String sql = isMysql ? MYSQL_SEARCH_SQL : POSTGRES_SEARCH_SQL;
        Calendar utc = Calendar.getInstance(UTC);
        List<ProductResponse> items = jdbcTemplate.query(
                sql,
                (ResultSetExtractor<List<ProductResponse>>) rs -> {
                    List<ProductResponse> rows = new ArrayList<>();
                    while (rs.next()) {
                        rows.add(mapRow(rs, utc));
                    }
                    return rows;
                },
                q,
                limit);
        return items == null ? List.of() : items;
    }

    private static void bindCreateParams(
            PreparedStatement ps,
            ProductCreateRequest request,
            String status,
            Timestamp createdAt,
            Calendar utc) throws SQLException {
        ps.setLong(1, request.categoryId());
        ps.setString(2, request.sku());
        ps.setString(3, request.name());
        ps.setString(4, request.description());
        ps.setInt(5, request.priceCents());
        ps.setInt(6, request.stock());
        ps.setString(7, status);
        ps.setTimestamp(8, createdAt, utc);
    }

    private static void bindUpdateParams(
            PreparedStatement ps,
            ProductUpdateRequest request,
            Long id) throws SQLException {
        if (request.name() != null) {
            ps.setString(1, request.name());
        } else {
            ps.setNull(1, Types.VARCHAR);
        }
        if (request.description() != null) {
            ps.setString(2, request.description());
        } else {
            ps.setNull(2, Types.VARCHAR);
        }
        if (request.priceCents() != null) {
            ps.setInt(3, request.priceCents());
        } else {
            ps.setNull(3, Types.INTEGER);
        }
        if (request.stock() != null) {
            ps.setInt(4, request.stock());
        } else {
            ps.setNull(4, Types.INTEGER);
        }
        if (request.status() != null) {
            ps.setString(5, request.status());
        } else {
            ps.setNull(5, Types.VARCHAR);
        }
        ps.setLong(6, id);
    }

    private static ProductResponse mapRow(ResultSet rs, Calendar utc) throws SQLException {
        Timestamp createdAt = rs.getTimestamp(9, utc);
        return new ProductResponse(
                rs.getLong(1),
                rs.getLong(2),
                rs.getString(3),
                rs.getString(4),
                rs.getString(5),
                rs.getInt(6),
                rs.getInt(7),
                rs.getString(8),
                createdAt == null ? null : createdAt.toInstant().toString());
    }
}
