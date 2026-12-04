package com.collegecontest.judge.controller;

import com.collegecontest.judge.dto.SubmissionRequest;
import com.collegecontest.judge.dto.SubmissionResult;
import com.collegecontest.judge.service.DockerExecutionService;
import com.collegecontest.service.SystemConfigService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

@RestController
public class ExecutionController {

    private final ObjectProvider<DockerExecutionService> dockerExecutionServiceProvider;
    private final ObjectProvider<SystemConfigService> systemConfigServiceProvider;

    public ExecutionController(
            ObjectProvider<DockerExecutionService> dockerExecutionServiceProvider,
            ObjectProvider<SystemConfigService> systemConfigServiceProvider) {
        this.dockerExecutionServiceProvider = dockerExecutionServiceProvider;
        this.systemConfigServiceProvider = systemConfigServiceProvider;
    }

    @PostMapping({"/execute", "/judge/run-custom"})
    public ResponseEntity<Map<String, Object>> execute(@RequestBody Map<String, Object> payload) {
        DockerExecutionService dockerExecutionService = dockerExecutionServiceProvider.getIfAvailable();
        if (dockerExecutionService == null) {
            Map<String, Object> unavailable = new HashMap<>();
            unavailable.put("status", "error");
            unavailable.put("output", "");
            unavailable.put("executionTime", 0);
            unavailable.put("memoryUsedMb", 0);
            unavailable.put("error", "Code execution sandbox is currently unavailable.");
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(unavailable);
        }

        SystemConfigService configService = systemConfigServiceProvider.getIfAvailable();
        int maxTimeout = configService != null ? Math.max(1, configService.getSandboxTimeoutSeconds()) : 5;
        int maxMemory = configService != null ? Math.max(64, configService.getSandboxMemoryLimitMb()) : 512;
        double maxCpus = configService != null ? Math.max(0.1, configService.getSandboxCpuLimitPercent() / 100.0) : 0.8;

        int requestedTimeout = Math.max(1, intValue(payload.get("timeLimitSeconds"), maxTimeout));
        int requestedMemory = Math.max(64, intValue(payload.get("memoryMb"), Math.min(256, maxMemory)));
        double requestedCpus = Math.max(0.1, doubleValue(payload.get("cpus"), Math.min(0.5, maxCpus)));

        SubmissionRequest request = new SubmissionRequest();
        request.setLanguage(stringValue(payload.get("language"), "java"));
        request.setCode(stringValue(payload.get("code"), ""));
        request.setStdin(stringValue(payload.get("input"), ""));
        request.setTimeLimitSeconds(Math.min(requestedTimeout, maxTimeout));
        request.setMemoryMb(Math.min(requestedMemory, maxMemory));
        request.setCpus(Math.min(requestedCpus, maxCpus));

        try {
            SubmissionResult result = dockerExecutionService.execute(request);
            return ResponseEntity.ok(toLegacyResponse(result));
        } catch (Exception ex) {
            Map<String, Object> failure = new HashMap<>();
            failure.put("status", "error");
            failure.put("output", "");
            failure.put("executionTime", 0);
            failure.put("memoryUsedMb", 0);
            failure.put("error", ex.getMessage() != null && !ex.getMessage().isBlank()
                    ? ex.getMessage()
                    : "Sandbox execution failed.");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(failure);
        }
    }

    private Map<String, Object> toLegacyResponse(SubmissionResult result) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("status", normalizeStatus(result.getStatus()));
        payload.put("output", safe(result.getStdout()));
        payload.put("executionTime", toMillis(result.getRuntimeSeconds()));

        String stderr = safe(result.getStderr());
        if (!stderr.isBlank()) {
            payload.put("error", stderr);
        } else if (!"success".equals(payload.get("status"))) {
            payload.put("error", result.getStatus());
        } else {
            payload.put("error", null);
        }
        return payload;
    }

    private String normalizeStatus(String status) {
        if (status == null) {
            return "error";
        }
        String normalized = status.trim().toUpperCase();
        return switch (normalized) {
            case "ACCEPTED", "SUCCESS" -> "success";
            case "TIME_LIMIT", "TIMEOUT" -> "timeout";
            case "COMPILE_ERROR" -> "compile_error";
            case "RUNTIME_ERROR", "FAILED", "ERROR" -> "runtime_error";
            default -> "error";
        };
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private int toMillis(Double runtimeSeconds) {
        if (runtimeSeconds == null) {
            return 0;
        }
        return (int) Math.max(0, Math.round(runtimeSeconds * 1000.0));
    }

    private String stringValue(Object value, String fallback) {
        if (value == null) {
            return fallback;
        }
        String normalized = value.toString().trim();
        return normalized.isEmpty() ? fallback : normalized;
    }

    private int intValue(Object value, int fallback) {
        if (value == null) {
            return fallback;
        }
        try {
            return Integer.parseInt(value.toString());
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    private double doubleValue(Object value, double fallback) {
        if (value == null) {
            return fallback;
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }
}
