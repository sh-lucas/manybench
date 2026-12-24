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
	Pod                string           `json:"pod"`
	Name               string           `json:"name"`
	Cgroup             string           `json:"cgroup"`
	CPUStat            map[string]int64 `json:"cpu_stat"`
	MemoryCurrentBytes int64            `json:"memory_current_bytes"`
	MemoryPeakBytes    int64            `json:"memory_peak_bytes"`
	MemoryAnonBytes    int64            `json:"memory_anon_bytes"`
	MemoryFileBytes    int64            `json:"memory_file_bytes"`
}

type Snapshot struct {
	TimestampNs int64                     `json:"timestamp_ns"`
	HostCPU     HostCPU                   `json:"host_cpu"`
	Container   *ContainerSnap            `json:"container,omitempty"`
	Pod         *ContainerSnap            `json:"pod,omitempty"`
	Containers  map[string]*ContainerSnap `json:"containers,omitempty"`
}

func main() {
	ns := flag.String("ns", "manybench", "Kubernetes namespace")
	selector := flag.String("selector", "app=manybench-api", "Pod label selector")
	container := flag.String("container", "", "Optional single container name (if empty with -all, captures all containers + pod)")
	all := flag.Bool("all", false, "Capture pod-level cgroup and all running containers (including native sidecars)")
	kubectl := flag.String("kubectl", "k3s kubectl", "kubectl command")
	flag.Parse()

	parts := strings.Fields(*kubectl)
	if len(parts) == 0 {
		fmt.Fprintln(os.Stderr, "cgsnap: empty -kubectl command")
		os.Exit(1)
	}
	args := append(parts[1:], "-n", *ns, "get", "pods", "-l", *selector, "--field-selector=status.phase=Running", "-o", "json")
	out, err := exec.Command(parts[0], args...).Output()
	if err != nil {
		fmt.Fprintf(os.Stderr, "cgsnap: kubectl get pods failed: %v\n", err)
		os.Exit(1)
	}

	pod, err := selectActivePod(out)
	if err != nil {
		fmt.Fprintf(os.Stderr, "cgsnap: %v\n", err)
		os.Exit(1)
	}

	podUID := strings.ReplaceAll(pod.Metadata.UID, "-", "_")
	var podCgDir string
	var containerCgDirs map[string]string
	var singleName, singleCgDir string

	if *all {
		podCgDir, containerCgDirs = resolvePodAndContainerDirs(pod, podUID)
	} else {
		singleName, singleCgDir = resolveContainerDir(pod, podUID, *container)
		if singleCgDir == "" {
			fmt.Fprintf(os.Stderr, "cgsnap: cgroup not found for pod=%s container=%q\n", pod.Metadata.Name, *container)
			os.Exit(1)
		}
	}

	// Capture timestamp, host /proc/stat, and cgroup counters together AFTER kubectl & glob resolution.
	snap := Snapshot{
		TimestampNs: time.Now().UnixNano(),
		HostCPU:     readProcStat(),
	}
	if *all {
		snap.Pod = readCgroupSnap(pod.Metadata.Name, "pod", podCgDir)
		snap.Containers = make(map[string]*ContainerSnap, len(containerCgDirs))
		for name, dir := range containerCgDirs {
			snap.Containers[name] = readCgroupSnap(pod.Metadata.Name, name, dir)
		}
		if c, ok := snap.Containers["api"]; ok {
			snap.Container = c
		}
	} else {
		snap.Container = readCgroupSnap(pod.Metadata.Name, singleName, singleCgDir)
	}

	enc := json.NewEncoder(os.Stdout)
	if err := enc.Encode(snap); err != nil {
		fmt.Fprintf(os.Stderr, "cgsnap: encode snapshot failed: %v\n", err)
		os.Exit(1)
	}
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

type podItem struct {
	Metadata struct {
		Name              string  `json:"name"`
		UID               string  `json:"uid"`
		DeletionTimestamp *string `json:"deletionTimestamp,omitempty"`
	} `json:"metadata"`
	Status struct {
		Phase                 string            `json:"phase"`
		ContainerStatuses     []containerStatus `json:"containerStatuses"`
		InitContainerStatuses []containerStatus `json:"initContainerStatuses"`
	} `json:"status"`
}

type podList struct {
	Items []podItem `json:"items"`
}

type containerStatus struct {
	Name        string `json:"name"`
	ContainerID string `json:"containerID"`
	Started     *bool  `json:"started,omitempty"`
	Ready       bool   `json:"ready"`
}

func selectActivePod(podJSON []byte) (*podItem, error) {
	var list podList
	if err := json.Unmarshal(podJSON, &list); err != nil {
		return nil, fmt.Errorf("parse kubectl pod list: %w", err)
	}
	var fallback *podItem
	for i := range list.Items {
		p := &list.Items[i]
		if p.Status.Phase != "Running" {
			continue
		}
		if p.Metadata.DeletionTimestamp != nil && *p.Metadata.DeletionTimestamp != "" {
			continue
		}
		allReady := len(p.Status.ContainerStatuses) > 0
		for _, cs := range p.Status.ContainerStatuses {
			if !cs.Ready {
				allReady = false
				break
			}
		}
		if allReady {
			return p, nil
		}
		if fallback == nil {
			fallback = p
		}
	}
	if fallback != nil {
		return fallback, nil
	}
	return nil, fmt.Errorf("no active Running non-terminating pod found")
}

func findPodCgroupDir(podUID string) string {
	patterns := []string{
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/*/kubepods-*-pod%s.slice", podUID),
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/kubepods-*-pod%s.slice", podUID),
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/*pod%s*", podUID),
	}
	for _, pat := range patterns {
		matches, _ := filepath.Glob(pat)
		for _, m := range matches {
			if st, err := os.Stat(filepath.Join(m, "cpu.stat")); err == nil && !st.IsDir() {
				return m
			}
		}
	}
	return ""
}

func findContainerCgroupDir(podUID, cid string) string {
	patterns := []string{
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/*/kubepods-*-pod%s.slice/*%s*", podUID, cid),
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/kubepods-*-pod%s.slice/*%s*", podUID, cid),
		fmt.Sprintf("/sys/fs/cgroup/kubepods.slice/*/*%s*", cid),
	}
	for _, pat := range patterns {
		matches, _ := filepath.Glob(pat)
		for _, m := range matches {
			if st, err := os.Stat(filepath.Join(m, "cpu.stat")); err == nil && !st.IsDir() {
				return m
			}
		}
	}
	return ""
}

func readCgroupSnap(podName, name, cgDir string) *ContainerSnap {
	if cgDir == "" {
		return nil
	}
	memStat := parseKV(filepath.Join(cgDir, "memory.stat"))
	return &ContainerSnap{
		Pod:                podName,
		Name:               name,
		Cgroup:             cgDir,
		CPUStat:            parseKV(filepath.Join(cgDir, "cpu.stat")),
		MemoryCurrentBytes: readInt(filepath.Join(cgDir, "memory.current")),
		MemoryPeakBytes:    readInt(filepath.Join(cgDir, "memory.peak")),
		MemoryAnonBytes:    memStat["anon"],
		MemoryFileBytes:    memStat["file"],
	}
}

func resolvePodAndContainerDirs(pod *podItem, podUID string) (string, map[string]string) {
	podCgDir := findPodCgroupDir(podUID)
	dirs := make(map[string]string)

	allStatuses := make([]containerStatus, 0, len(pod.Status.ContainerStatuses)+len(pod.Status.InitContainerStatuses))
	allStatuses = append(allStatuses, pod.Status.ContainerStatuses...)
	for _, st := range pod.Status.InitContainerStatuses {
		// Include native sidecar initContainers that are currently running.
		if st.Ready || (st.Started != nil && *st.Started) {
			allStatuses = append(allStatuses, st)
		}
	}

	for _, st := range allStatuses {
		idx := strings.Index(st.ContainerID, "://")
		if idx < 0 {
			continue
		}
		cid := st.ContainerID[idx+3:]
		if cgDir := findContainerCgroupDir(podUID, cid); cgDir != "" {
			dirs[st.Name] = cgDir
		}
	}
	return podCgDir, dirs
}

func resolveContainerDir(pod *podItem, podUID, wantName string) (string, string) {
	allStatuses := append([]containerStatus{}, pod.Status.ContainerStatuses...)
	allStatuses = append(allStatuses, pod.Status.InitContainerStatuses...)

	for _, st := range allStatuses {
		if wantName != "" && st.Name != wantName {
			continue
		}
		if idx := strings.Index(st.ContainerID, "://"); idx >= 0 {
			cid := st.ContainerID[idx+3:]
			if cgDir := findContainerCgroupDir(podUID, cid); cgDir != "" {
				return st.Name, cgDir
			}
		}
	}
	return "", ""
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
