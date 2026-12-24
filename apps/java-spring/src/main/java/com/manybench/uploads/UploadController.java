package com.manybench.uploads;

import com.manybench.uploads.dto.UploadResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
@RequestMapping("/api/uploads")
public class UploadController {

    private final UploadService service;

    public UploadController(UploadService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<UploadResponse> upload(
            HttpServletRequest request,
            @RequestHeader(name = "X-Filename", required = false, defaultValue = "upload.bin") String filename,
            @RequestHeader(
                    name = HttpHeaders.CONTENT_TYPE,
                    required = false,
                    defaultValue = MediaType.APPLICATION_OCTET_STREAM_VALUE) String contentType) throws IOException {
        UploadResponse stored = service.store(
                request.getInputStream(),
                request.getContentLengthLong(),
                filename,
                contentType);
        return ResponseEntity.status(HttpStatus.CREATED).body(stored);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable("id") Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
