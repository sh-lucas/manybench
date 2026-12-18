package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type HostCPU struct {
	TotalJiffies int64 `json:"total_jiffies"`
	IdleJiffies  int64 `json:"idle_jiffies"`
	BusyJiffies  int64 `json:"busy_jiffies"`
}

type ContainerSnap struct {
	Pod                 string           `json:"pod"`
	Name                string           `json:"name"`
	Cgroup              string           `json:"cgroup"`
	CPUStat             map[string]int64 `json:"cpu_stat"`
	MemoryCurrentBytes  int64            `json:"memory_current_bytes"`
	MemoryPeakBytes     int64            `json:"memory_peak_bytes"`
}

type Snapshot struct {
	TimestampNs int64          `json:"timestamp_ns"`
	HostCPU     HostCPU        `json:"host_cpu"`
	Container   *ContainerSnap `json:"container"`
}

func main() {
	ns := flag.String("ns", "manybench", "Kubernetes namespace")
	selector := flag.String("selector", "app=manybench-api", "Pod label selector")
	container := flag.String("container", "", "Optional container name")
	kubectl := flag.String("kubectl", "k3s kubectl", "kubectl command")
	flag.Parse()

	snap := Snapshot{
		TimestampNs: time.Now().UnixNano(),
		HostCPU:     readProcStat(),
	}

	parts := strings.Fields(*kubectl)
	args := append(parts[1:], "-n", *ns, "get", "pods", "-l", *selector, "--field-selector=status.phase=Running", "-o", "json")
	out, err := exec.Command(parts[0], args...).Output()
	if err == nil {
		snap.Container = findContainer(out, *container)
	}

	enc := json.NewEncoder(os.Stdout)
	enc.Encode(snap)
}

func readProcStat() HostCPU {
	b, err := os.ReadFile("/proc/stat")
	if err != nil {
		return HostCPU{}
	}
	for _, line := range strings.Split(string(b), "\n") {
		if strings.HasPrefix(line, "cpu ") {
			fields := strings.Fields(line)[1:]
			var total, idle int64
			for i, f := range fields {
				v, _ := strconv.ParseInt(f, 10, 64)
				total += v
				if i == 3 || i == 4 {
					idle += v
				}
			}
			return HostCPU{TotalJiffies: total, IdleJiffies: idle, BusyJiffies: total - idle}
		}
	}
	return HostCPU{}
}

func findContainer(podJSON []byte, wantName string) *ContainerSnap {
	var list struct {
		Items []struct {
			Metadata struct {
				Name string `json:"name"`
				UID  string `json:"uid"`
			} `json:"metadata"`
			Status struct {
				ContainerStatuses []struct {
					Name        string `json:"name"`
					ContainerID string `json:"containerID"`
				} `json:"containerStatuses"`
			} `json:"status"`
		} `json:"items"`
	}
	if err := json.Unmarshal(podJSON, &list); err != nil || len(list.Items) == 0 {
		return nil
	}
	pod := list.Items[0]
	podUID := strings.ReplaceAll(pod.Metadata.UID, "-", "_")
	var cid, cname string
	for _, st := range pod.Status.ContainerStatuses {
		if wantName != "" && st.Name != wantName {
			continue
		}
		if idx := strings.Index(st.ContainerID, "://"); idx >= 0 {
			cid = st.ContainerID[idx+3:]
			cname = st.Name
			break
		}
	}
	if cid == "" {
		return nil
	}

	patterns := []string{
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/*/kubepods-*-pod%s.slice/*%s*", podUID, cid),
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/kubepods-*-pod%s.slice/*%s*", podUID, cid),
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/*/*%s*", cid),
	}
	var cgDir string
	for _, pat := range patterns {
		matches, _ := filepath.Glob(pat)
		for _, m := range matches {
			if st, err := os.Stat(filepath.Join(m, "cpu.stat")); err == nil && !st.IsDir() {
				cgDir = m
				break
			}
		}
		if cgDir != "" {
			break
		}
	}
	if cgDir == "" {
		return nil
	}
	return &ContainerSnap{
		Pod:                pod.Metadata.Name,
		Name:               cname,
		Cgroup:             cgDir,
		CPUStat:            parseKV(filepath.Join(cgDir, "cpu.stat")),
		MemoryCurrentBytes: readInt(filepath.Join(cgDir, "memory.current")),
		MemoryPeakBytes:    readInt(filepath.Join(cgDir, "memory.peak")),
	}
}

func parseKV(path string) map[string]int64 {
	res := make(map[string]int64)
	b, err := os.ReadFile(path)
	if err != nil {
		return res
	}
	for _, line := range strings.Split(string(b), "\n") {
		f := strings.Fields(line)
		if len(f) == 2 {
			if v, err := strconv.ParseInt(f[1], 10, 64); err == nil {
				res[f[0]] = v
			}
		}
	}
	return res
}

func readInt(path string) int64 {
	b, err := os.ReadFile(path)
	if err != nil {
		return 0
	}
	v, _ := strconv.ParseInt(strings.TrimSpace(string(b)), 10, 64)
	return v
}
