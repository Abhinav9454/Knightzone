package com.collegecontest.controller;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("")
public class HealthController {

    private final Map<String, HealthIndicator> healthIndicators;

    public HealthController(ObjectProvider<Map<String, HealthIndicator>> healthIndicatorsProvider) {
        Map<String, HealthIndicator> provided = healthIndicatorsProvider.getIfAvailable();
        this.healthIndicators = provided != null ? provided : Map.of();
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("{\"status\":\"UP\"}");
    }

    @GetMapping("/health/details")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> healthDetails() {
        Map<String, String> components = new LinkedHashMap<>();
        components.put("api", "UP");

        for (Map.Entry<String, HealthIndicator> entry : healthIndicators.entrySet()) {
            try {
                Health h = entry.getValue().health();
                components.put(entry.getKey(), h != null && h.getStatus() != null ? h.getStatus().getCode() : "UNKNOWN");
            } catch (Exception ex) {
                components.put(entry.getKey(), "DOWN");
            }
        }

        boolean anyDown = components.values().stream().anyMatch("DOWN"::equalsIgnoreCase);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", anyDown ? "DEGRADED" : "UP");
        body.put("components", components);
        return ResponseEntity.ok(body);
    }
}
