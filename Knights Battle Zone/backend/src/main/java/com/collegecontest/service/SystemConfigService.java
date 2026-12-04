package com.collegecontest.service;

import com.collegecontest.model.SystemConfig;
import com.collegecontest.repository.SystemConfigRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

/**
 * Loads, validates, and persists runtime platform configuration toggles.
 */
@Service
public class SystemConfigService {

    public static final String KEY_MAINTENANCE_MODE = "maintenanceMode";
    public static final String KEY_REGISTRATION_OPEN = "registrationOpen";
    public static final String KEY_AI_HINTS_ENABLED = "aiHintsEnabled";
    public static final String KEY_SANDBOX_CPU_LIMIT = "sandboxCpuLimitPercent";
    public static final String KEY_SANDBOX_MEMORY_LIMIT = "sandboxMemoryLimitMb";
    public static final String KEY_SANDBOX_TIMEOUT = "sandboxTimeoutSeconds";
    public static final String KEY_PROCTORING_STRIKES = "strictProctoringStrikes";
    public static final String KEY_ANNOUNCEMENT_BANNER = "announcementBanner";

    private static final Map<String, Object> DEFAULT_CONFIG = createDefaults();

    private final SystemConfigRepository systemConfigRepository;
    private final AuditLogService auditLogService;

    public SystemConfigService(
            SystemConfigRepository systemConfigRepository,
            AuditLogService auditLogService) {
        this.systemConfigRepository = systemConfigRepository;
        this.auditLogService = auditLogService;
    }

    private static Map<String, Object> createDefaults() {
        Map<String, Object> defaults = new LinkedHashMap<>();
        defaults.put(KEY_MAINTENANCE_MODE, false);
        defaults.put(KEY_REGISTRATION_OPEN, true);
        defaults.put(KEY_AI_HINTS_ENABLED, true);
        defaults.put(KEY_SANDBOX_CPU_LIMIT, 80);
        defaults.put(KEY_SANDBOX_MEMORY_LIMIT, 512);
        defaults.put(KEY_SANDBOX_TIMEOUT, 5);
        defaults.put(KEY_PROCTORING_STRIKES, 3);
        defaults.put(KEY_ANNOUNCEMENT_BANNER, "");
        return Collections.unmodifiableMap(defaults);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> loadMergedConfig() {
        Map<String, Object> merged = new LinkedHashMap<>(DEFAULT_CONFIG);
        String lastModifiedBy = "";
        LocalDateTime latestUpdate = null;

        for (SystemConfig row : systemConfigRepository.findAll()) {
            String key = row.getConfigKey();
            if (DEFAULT_CONFIG.containsKey(key)) {
                merged.put(key, coerceStoredValue(key, row.getConfigValue()));
                if (row.getUpdatedAt() != null && (latestUpdate == null || row.getUpdatedAt().isAfter(latestUpdate))) {
                    latestUpdate = row.getUpdatedAt();
                    lastModifiedBy = row.getLastModifiedBy() != null ? row.getLastModifiedBy() : "";
                }
            }
        }

        merged.put("lastModifiedBy", lastModifiedBy);
        merged.put("lastUpdatedAt", latestUpdate != null ? latestUpdate.toString() : "");
        return merged;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPublicConfig() {
        Map<String, Object> full = loadMergedConfig();
        Map<String, Object> pub = new LinkedHashMap<>();
        pub.put(KEY_MAINTENANCE_MODE, full.get(KEY_MAINTENANCE_MODE));
        pub.put(KEY_REGISTRATION_OPEN, full.get(KEY_REGISTRATION_OPEN));
        pub.put(KEY_AI_HINTS_ENABLED, full.get(KEY_AI_HINTS_ENABLED));
        pub.put(KEY_ANNOUNCEMENT_BANNER, full.get(KEY_ANNOUNCEMENT_BANNER));
        return pub;
    }

    @Transactional
    public Map<String, Object> updateConfig(Map<String, Object> updates, String actor) {
        if (updates == null || updates.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Configuration updates payload is required");
        }

        LocalDateTime now = LocalDateTime.now();
        List<String> updatedKeys = new ArrayList<>();

        for (Map.Entry<String, Object> entry : updates.entrySet()) {
            String key = entry.getKey();
            if (!DEFAULT_CONFIG.containsKey(key) || entry.getValue() == null) {
                continue;
            }
            Object validated = parseAndValidate(key, entry.getValue());
            systemConfigRepository.save(new SystemConfig(key, String.valueOf(validated), actor, now));
            updatedKeys.add(key + "=" + validated);
        }

        if (!updatedKeys.isEmpty() && auditLogService != null) {
            auditLogService.record(
                    actor,
                    "UPDATE_SYSTEM_CONFIG",
                    "/admin/config",
                    "SUCCESS",
                    "Updated configuration: " + String.join(", ", updatedKeys)
            );
        }

        return loadMergedConfig();
    }

    @Transactional(readOnly = true)
    public boolean isMaintenanceMode() {
        return getBoolean(KEY_MAINTENANCE_MODE, false);
    }

    @Transactional(readOnly = true)
    public boolean isRegistrationOpen() {
        return getBoolean(KEY_REGISTRATION_OPEN, true);
    }

    @Transactional(readOnly = true)
    public boolean isAiHintsEnabled() {
        return getBoolean(KEY_AI_HINTS_ENABLED, true);
    }

    @Transactional(readOnly = true)
    public int getSandboxCpuLimitPercent() {
        return getInt(KEY_SANDBOX_CPU_LIMIT, 80);
    }

    @Transactional(readOnly = true)
    public int getSandboxMemoryLimitMb() {
        return getInt(KEY_SANDBOX_MEMORY_LIMIT, 512);
    }

    @Transactional(readOnly = true)
    public int getSandboxTimeoutSeconds() {
        return getInt(KEY_SANDBOX_TIMEOUT, 5);
    }

    @Transactional(readOnly = true)
    public int getStrictProctoringStrikes() {
        return getInt(KEY_PROCTORING_STRIKES, 3);
    }

    private boolean getBoolean(String key, boolean fallback) {
        return systemConfigRepository.findById(key)
                .map(cfg -> "true".equalsIgnoreCase(String.valueOf(cfg.getConfigValue()).trim()))
                .orElse(fallback);
    }

    private int getInt(String key, int fallback) {
        return systemConfigRepository.findById(key)
                .map(cfg -> {
                    try {
                        return Integer.parseInt(String.valueOf(cfg.getConfigValue()).trim());
                    } catch (NumberFormatException ex) {
                        return fallback;
                    }
                })
                .orElse(fallback);
    }

    private Object parseAndValidate(String key, Object rawValue) {
        Object defaultVal = DEFAULT_CONFIG.get(key);
        if (defaultVal instanceof Boolean) {
            if (rawValue instanceof Boolean b) {
                return b;
            }
            String s = String.valueOf(rawValue).trim().toLowerCase(Locale.ROOT);
            if ("true".equals(s)) return true;
            if ("false".equals(s)) return false;
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid boolean for " + key);
        }
        if (defaultVal instanceof Integer) {
            int parsed;
            if (rawValue instanceof Number n) {
                parsed = n.intValue();
            } else {
                try {
                    parsed = Integer.parseInt(String.valueOf(rawValue).trim());
                } catch (NumberFormatException ex) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid integer for " + key);
                }
            }
            validateIntBounds(key, parsed);
            return parsed;
        }
        String text = String.valueOf(rawValue).trim();
        if (text.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, key + " exceeds maximum length of 500 characters");
        }
        return text;
    }

    private void validateIntBounds(String key, int value) {
        switch (key) {
            case KEY_SANDBOX_CPU_LIMIT -> {
                if (value < 10 || value > 100) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "sandboxCpuLimitPercent must be between 10 and 100");
                }
            }
            case KEY_SANDBOX_MEMORY_LIMIT -> {
                if (value < 64 || value > 2048) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "sandboxMemoryLimitMb must be between 64 and 2048");
                }
            }
            case KEY_SANDBOX_TIMEOUT -> {
                if (value < 1 || value > 30) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "sandboxTimeoutSeconds must be between 1 and 30");
                }
            }
            case KEY_PROCTORING_STRIKES -> {
                if (value < 1 || value > 10) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "strictProctoringStrikes must be between 1 and 10");
                }
            }
            default -> {
            }
        }
    }

    private Object coerceStoredValue(String key, String rawValue) {
        Object defaultVal = DEFAULT_CONFIG.get(key);
        if (defaultVal instanceof Boolean) {
            return Boolean.valueOf(rawValue);
        }
        if (defaultVal instanceof Integer) {
            try {
                return Integer.valueOf(rawValue);
            } catch (NumberFormatException ex) {
                return defaultVal;
            }
        }
        return rawValue != null ? rawValue : "";
    }
}
