package com.manybench.uploads;

import com.manybench.config.DatabaseSettings;
import com.manybench.uploads.dto.UploadResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Calendar;
import java.util.HexFormat;
import java.util.Objects;
import java.util.TimeZone;
import java.util.UUID;

@Service
public class UploadService implements InitializingBean {

    private static final Logger log = LoggerFactory.getLogger(UploadService.class);
    private static final long MAX_UPLOAD_BYTES = 10L * 1024L * 1024L;
    private static final int STREAM_BUFFER_SIZE = 64 * 1024;
    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

    private static final String POSTGRES_INSERT_SQL = """
            INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            RETURNING id
            """;

    private static final String MYSQL_INSERT_SQL = """
            INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """;

    private static final String POSTGRES_DELETE_SQL =
            "DELETE FROM media_files WHERE id = ? RETURNING storage_path";

    private static final String MYSQL_SELECT_PATH_FOR_UPDATE_SQL =
            "SELECT storage_path FROM media_files WHERE id = ? FOR UPDATE";

    private static final String MYSQL_DELETE_SQL =
            "DELETE FROM media_files WHERE id = ?";

    private final JdbcTemplate jdbcTemplate;
    private final boolean isMysql;
    private final TransactionTemplate transactionTemplate;
    private final Path uploadDir;

    public UploadService(
            JdbcTemplate jdbcTemplate,
            DatabaseSettings settings,
            @Value("${UPLOAD_DIR:/data/uploads}") String uploadDir) {
        this.jdbcTemplate = jdbcTemplate;
        this.isMysql = settings.driver().equals("mysql");
        DataSource dataSource = Objects.requireNonNull(
                jdbcTemplate.getDataSource(), "JdbcTemplate has no DataSource");
        this.transactionTemplate = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        this.uploadDir = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    @Override
    public void afterPropertiesSet() throws IOException {
        Files.createDirectories(uploadDir);
    }

    public UploadResponse store(
            InputStream inputStream,
            long contentLength,
            String filename,
            String contentType) {
        if (contentLength > MAX_UPLOAD_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "upload exceeds 10MB");
        }

        String safeFilename = filename == null || filename.isBlank() ? "upload.bin" : filename;
        if (safeFilename.length() > 255) {
            safeFilename = safeFilename.substring(0, 255);
        }

        String safeContentType = contentType == null || contentType.isBlank()
                ? MediaType.APPLICATION_OCTET_STREAM_VALUE
                : contentType;
        if (safeContentType.length() > 128) {
            safeContentType = safeContentType.substring(0, 128);
        }

        // Stream directly to disk while computing SHA-256 so oversized payloads never
        // buffer into JVM heap and no DB connection is held during disk/network I/O.
        String uniqueId = UUID.randomUUID().toString().replace("-", "");
        Path target = uploadDir.resolve(uniqueId + ".bin");
        MessageDigest digest = newSha256();
        long totalBytes = 0L;
        boolean fileCreated = false;
        try {
            try (OutputStream out = Files.newOutputStream(
                    target, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE)) {
                fileCreated = true;
                byte[] buffer = new byte[STREAM_BUFFER_SIZE];
                while (true) {
                    int maxRead = (int) Math.min(buffer.length, (MAX_UPLOAD_BYTES - totalBytes) + 1L);
                    int read = inputStream.read(buffer, 0, maxRead);
                    if (read == -1) {
                        break;
                    }
                    totalBytes += read;
                    if (totalBytes > MAX_UPLOAD_BYTES) {
                        throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "upload exceeds 10MB");
                    }
                    digest.update(buffer, 0, read);
                    out.write(buffer, 0, read);
                }
            }
        } catch (ResponseStatusException exception) {
            if (fileCreated) {
                deleteQuietly(target);
            }
            throw exception;
        } catch (IOException exception) {
            if (fileCreated) {
                deleteQuietly(target);
            }
            throw new UncheckedIOException("failed to store uploaded file", exception);
        } catch (RuntimeException exception) {
            if (fileCreated) {
                deleteQuietly(target);
            }
            throw exception;
        }

        String sha256 = HexFormat.of().formatHex(digest.digest());
        try {
            long id = insertMetadata(safeFilename, safeContentType, totalBytes, sha256, target.toString());
            return new UploadResponse(id, safeFilename, safeContentType, totalBytes, sha256);
        } catch (RuntimeException exception) {
            deleteQuietly(target);
            throw exception;
        }
    }

    public void delete(Long id) {
        String storagePath;
        if (isMysql) {
            storagePath = transactionTemplate.execute(status -> {
                String path = jdbcTemplate.query(
                        MYSQL_SELECT_PATH_FOR_UPDATE_SQL,
                        (ResultSetExtractor<String>) rs -> rs.next() ? rs.getString(1) : null,
                        id);
                if (path == null) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "upload not found");
                }
                int deleted = jdbcTemplate.update(MYSQL_DELETE_SQL, id);
                if (deleted == 0) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "upload not found");
                }
                return path;
            });
        } else {
            storagePath = jdbcTemplate.query(
                    POSTGRES_DELETE_SQL,
                    (ResultSetExtractor<String>) rs -> rs.next() ? rs.getString(1) : null,
                    id);
            if (storagePath == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "upload not found");
            }
        }

        // Delete the file from disk only after the DB deletion has committed.
        if (storagePath != null) {
            deleteQuietly(Path.of(storagePath));
        }
    }

    private long insertMetadata(
            String filename,
            String contentType,
            long sizeBytes,
            String sha256,
            String storagePath) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        Timestamp createdAt = Timestamp.from(now);
        Calendar utc = Calendar.getInstance(UTC);

        if (isMysql) {
            KeyHolder keyHolder = new GeneratedKeyHolder();
            jdbcTemplate.update(
                    con -> {
                        PreparedStatement ps = con.prepareStatement(
                                MYSQL_INSERT_SQL,
                                Statement.RETURN_GENERATED_KEYS);
                        ps.setString(1, filename);
                        ps.setString(2, contentType);
                        ps.setLong(3, sizeBytes);
                        ps.setString(4, sha256);
                        ps.setString(5, storagePath);
                        ps.setTimestamp(6, createdAt, utc);
                        return ps;
                    },
                    keyHolder);
            Number key = keyHolder.getKey();
            if (key == null) {
                throw new IllegalStateException("media_files insert returned no generated key");
            }
            return key.longValue();
        }

        Long id = jdbcTemplate.query(
                con -> {
                    PreparedStatement ps = con.prepareStatement(POSTGRES_INSERT_SQL);
                    ps.setString(1, filename);
                    ps.setString(2, contentType);
                    ps.setLong(3, sizeBytes);
                    ps.setString(4, sha256);
                    ps.setString(5, storagePath);
                    ps.setTimestamp(6, createdAt, utc);
                    return ps;
                },
                (ResultSetExtractor<Long>) rs -> rs.next() ? rs.getLong(1) : null);
        if (id == null) {
            throw new IllegalStateException("media_files insert returned no id");
        }
        return id;
    }

    private static void deleteQuietly(Path target) {
        try {
            Files.deleteIfExists(target);
        } catch (IOException exception) {
            log.warn("failed to delete upload file {}: {}", target, exception.getMessage());
        }
    }

    private static MessageDigest newSha256() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
