package com.manybench.uploads.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.manybench.uploads.MediaFile;

public record UploadResponse(
        @JsonProperty("id") Long id,
        @JsonProperty("filename") String filename,
        @JsonProperty("content_type") String contentType,
        @JsonProperty("size_bytes") Long sizeBytes,
        @JsonProperty("sha256") String sha256
) {

    public static UploadResponse from(MediaFile mediaFile) {
        return new UploadResponse(
                mediaFile.getId(),
                mediaFile.getFilename(),
                mediaFile.getContentType(),
                mediaFile.getSizeBytes(),
                mediaFile.getSha256()
        );
    }
}
