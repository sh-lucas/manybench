package handlers

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const (
	maxUploadBytes  = 10 * 1024 * 1024
	sqlInsertUpload = `INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
		VALUES (?, ?, ?, ?, ?, ?) RETURNING id`
	sqlDeleteUpload = `DELETE FROM media_files WHERE id = ? RETURNING storage_path`
)

func uniqueUploadID() string {
	var b [16]byte
	if _, err := rand.Read(b[:]); err == nil {
		return hex.EncodeToString(b[:])
	}
	return fmt.Sprintf("%x", time.Now().UnixNano())
}

func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request) {
	if r.ContentLength > maxUploadBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "upload exceeds 10 MB limit")
		return
	}

	contentType := r.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	filename := r.Header.Get("X-Filename")
	if filename == "" {
		filename = "upload.bin"
	}

	storagePath := filepath.Join(s.uploadDir, uniqueUploadID()+".bin")
	f, err := os.OpenFile(storagePath, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o644)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to write upload")
		return
	}

	hasher := sha256.New()
	sizeBytes, copyErr := io.Copy(
		io.MultiWriter(f, hasher),
		io.LimitReader(r.Body, maxUploadBytes+1),
	)
	closeErr := f.Close()
	if copyErr != nil || closeErr != nil {
		_ = os.Remove(storagePath)
		writeError(w, http.StatusInternalServerError, "failed to write upload")
		return
	}
	if sizeBytes > maxUploadBytes {
		_ = os.Remove(storagePath)
		writeError(w, http.StatusRequestEntityTooLarge, "upload exceeds 10 MB limit")
		return
	}

	shaHex := hex.EncodeToString(hasher.Sum(nil))
	now := time.Now().UTC()

	st, err := s.db.PrepareWrite(r.Context(), sqlInsertUpload)
	if err != nil {
		_ = os.Remove(storagePath)
		writeError(w, http.StatusInternalServerError, "failed to save upload metadata")
		return
	}
	var id int64
	if err := st.QueryRowContext(r.Context(), filename, contentType, sizeBytes, shaHex, storagePath, s.nowValue(now)).Scan(&id); err != nil {
		_ = os.Remove(storagePath)
		writeError(w, http.StatusInternalServerError, "failed to save upload metadata")
		return
	}

	writeJSON(w, http.StatusCreated, UploadResult{
		ID:          id,
		Filename:    filename,
		ContentType: contentType,
		SizeBytes:   sizeBytes,
		SHA256:      shaHex,
	})
}

func (s *Server) handleDeleteUpload(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r.PathValue("id"))
	if !ok {
		writeError(w, http.StatusNotFound, "upload not found")
		return
	}

	stDel, err := s.db.PrepareWrite(r.Context(), sqlDeleteUpload)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete upload")
		return
	}
	var storagePath string
	err = stDel.QueryRowContext(r.Context(), id).Scan(&storagePath)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "upload not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete upload")
		return
	}

	if err := os.Remove(storagePath); err != nil && !errors.Is(err, os.ErrNotExist) {
		log.Printf("delete upload file %s: %v", storagePath, err)
	}
	w.WriteHeader(http.StatusNoContent)
}
