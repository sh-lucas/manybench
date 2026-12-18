package handlers

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const maxUploadBytes = 10 * 1024 * 1024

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
	if err := os.MkdirAll(s.uploadDir, 0o755); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create upload directory")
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
	query := fmt.Sprintf(
		`INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
		 VALUES (%s)`,
		placeholderRange(s.db, 1, 6),
	)
	args := []any{filename, contentType, sizeBytes, shaHex, storagePath, s.nowValue(now)}

	var id int64
	if s.db.Driver == "mysql" {
		res, err := s.db.Writer.ExecContext(r.Context(), query, args...)
		if err != nil {
			_ = os.Remove(storagePath)
			writeError(w, http.StatusInternalServerError, "failed to save upload metadata")
			return
		}
		id, err = res.LastInsertId()
		if err != nil {
			_ = os.Remove(storagePath)
			writeError(w, http.StatusInternalServerError, "failed to save upload metadata")
			return
		}
	} else {
		if err := s.db.Writer.QueryRowContext(r.Context(), query+" RETURNING id", args...).Scan(&id); err != nil {
			_ = os.Remove(storagePath)
			writeError(w, http.StatusInternalServerError, "failed to save upload metadata")
			return
		}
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

	selectQuery := fmt.Sprintf("SELECT storage_path FROM media_files WHERE id = %s", s.db.Placeholder(1))
	var storagePath string
	err := s.db.Reader.QueryRowContext(r.Context(), selectQuery, id).Scan(&storagePath)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "upload not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load upload")
		return
	}

	if err := os.Remove(storagePath); err != nil && !errors.Is(err, os.ErrNotExist) {
		writeError(w, http.StatusInternalServerError, "failed to remove upload file")
		return
	}

	deleteQuery := fmt.Sprintf("DELETE FROM media_files WHERE id = %s", s.db.Placeholder(1))
	res, err := s.db.Writer.ExecContext(r.Context(), deleteQuery, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete upload")
		return
	}
	affected, err := res.RowsAffected()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete upload")
		return
	}
	if affected == 0 {
		writeError(w, http.StatusNotFound, "upload not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
