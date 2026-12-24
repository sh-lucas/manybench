package main

import "testing"

func TestSelectActivePodFiltersTerminatingAndNonRunning(t *testing.T) {
	raw := []byte(`{
		"items": [
			{
				"metadata": {"name": "pod-term", "uid": "u1", "deletionTimestamp": "2026-01-01T00:00:00Z"},
				"status": {"phase": "Running", "containerStatuses": [{"name": "api", "ready": true}]}
			},
			{
				"metadata": {"name": "pod-pending", "uid": "u2"},
				"status": {"phase": "Pending", "containerStatuses": [{"name": "api", "ready": false}]}
			},
			{
				"metadata": {"name": "pod-notready", "uid": "u3"},
				"status": {"phase": "Running", "containerStatuses": [{"name": "api", "ready": false}]}
			},
			{
				"metadata": {"name": "pod-good", "uid": "u4"},
				"status": {"phase": "Running", "containerStatuses": [{"name": "api", "ready": true}]}
			}
		]
	}`)

	p, err := selectActivePod(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if p.Metadata.Name != "pod-good" {
		t.Fatalf("expected pod-good, got %s", p.Metadata.Name)
	}
}

func TestSelectActivePodRejectsAllTerminating(t *testing.T) {
	raw := []byte(`{
		"items": [
			{
				"metadata": {"name": "pod-term", "uid": "u1", "deletionTimestamp": "2026-01-01T00:00:00Z"},
				"status": {"phase": "Running", "containerStatuses": [{"name": "api", "ready": true}]}
			}
		]
	}`)

	if _, err := selectActivePod(raw); err == nil {
		t.Fatalf("expected error when only terminating pod exists")
	}
}
