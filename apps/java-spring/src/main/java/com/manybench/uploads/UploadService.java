package com.manybench.uploads;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class UploadService {

    private static final Logger log = LoggerFactory.getLogger(UploadService.class);
    private static final long MAX_UPLOAD_BYTES = 10L * 1024L * 1024L;

    private final MediaFileRepository repository;
    private final Path uploadDir;

    public UploadService(
            MediaFileRepository repository,
            @Value("${UPLOAD_DIR:/data/uploads}") String uploadDir) {
        this.repository = repository;
        this.uploadDir = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    public MediaFile store(byte[] bytes, String filename, String contentType) {
        if (bytes.length > MAX_UPLOAD_BYTES) {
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

        // Compute SHA-256 and persist file bytes before acquiring a DB connection.
        String sha256 = sha256Hex(bytes);
        Path target;
        try {
            Files.createDirectories(uploadDir);
            String uniqueId = UUID.randomUUID().toString().replace("-", "");
            target = uploadDir.resolve(uniqueId + ".bin");
            Files.write(target, bytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        } catch (IOException exception) {
            throw new UncheckedIOException("failed to store uploaded file", exception);
        }

        MediaFile mediaFile = new MediaFile();
        mediaFile.setFilename(safeFilename);
        mediaFile.setContentType(safeContentType);
        mediaFile.setSizeBytes((long) bytes.length);
        mediaFile.setSha256(sha256);
        mediaFile.setStoragePath(target.toString());
        mediaFile.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        try {
            return repository.save(mediaFile);
        } catch (RuntimeException exception) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException deleteException) {
                log.warn("failed to clean up upload file {} after DB error: {}", target, deleteException.getMessage());
            }
            throw exception;
        }
    }

    @Transactional
    public void delete(Long id) {
        MediaFile mediaFile = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "upload not found"));

        try {
            Files.deleteIfExists(Path.of(mediaFile.getStoragePath()));
        } catch (IOException exception) {
            log.warn("failed to delete upload file {}: {}", mediaFile.getStoragePath(), exception.getMessage());
        }
        repository.delete(mediaFile);
    }

    private static String sha256Hex(byte[] bytes) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
