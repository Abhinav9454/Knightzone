package com.collegecontest.controller;

import com.collegecontest.service.SystemConfigService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Exposes non-sensitive platform toggles (maintenance mode, registration status, announcement banner).
 */
@RestController
@RequestMapping("/system")
public class SystemPublicConfigController {

    private final SystemConfigService systemConfigService;

    public SystemPublicConfigController(SystemConfigService systemConfigService) {
        this.systemConfigService = systemConfigService;
    }

    @GetMapping("/public-config")
    public ResponseEntity<Map<String, Object>> getPublicConfig() {
        return ResponseEntity.ok(systemConfigService.getPublicConfig());
    }
}
