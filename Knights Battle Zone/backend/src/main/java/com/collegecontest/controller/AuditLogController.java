package com.collegecontest.controller;

import com.collegecontest.model.AuditLog;
import com.collegecontest.repository.AuditLogRepository;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.*;

@RestController
@RequestMapping("/audit-logs")
public class AuditLogController {

    private final AuditLogRepository auditLogRepository;

    public AuditLogController(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getLogs(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String action) {
        String normalizedSearch = (search == null || search.isBlank()) ? null : search.trim();
        String normalizedAction = (action == null || action.isBlank() || "ALL".equalsIgnoreCase(action)) ? null : action.trim();

        List<AuditLog> rows = (normalizedSearch == null && normalizedAction == null)
                ? auditLogRepository.findTop500ByOrderByCreatedAtDesc()
                : auditLogRepository.searchLogs(normalizedSearch, normalizedAction);

        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (AuditLog log : rows) {
            result.add(toPayload(log));
        }
        return ResponseEntity.ok(result);
    }

    @GetMapping("/export")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> exportLogsCsv() {
        List<AuditLog> rows = auditLogRepository.findTop500ByOrderByCreatedAtDesc();
        StringBuilder csv = new StringBuilder();
        csv.append("ID,Timestamp,Actor,Action,Resource,IP_Address,Status,Details\n");
        for (AuditLog log : rows) {
            csv.append(csvCell(log.getId())).append(',')
               .append(csvCell(log.getCreatedAt())).append(',')
               .append(csvCell(log.getActorEmail())).append(',')
               .append(csvCell(log.getAction())).append(',')
               .append(csvCell(log.getResource())).append(',')
               .append(csvCell(log.getIpAddress())).append(',')
               .append(csvCell(log.getStatus())).append(',')
               .append(csvCell(log.getDetails())).append('\n');
        }

        byte[] bytes = csv.toString().getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"knightzone-audit-trail.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    private Map<String, Object> toPayload(AuditLog log) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", log.getId());
        map.put("timestamp", log.getCreatedAt() != null ? log.getCreatedAt().toString() : "");
        map.put("actorEmail", log.getActorEmail());
        map.put("action", log.getAction());
        map.put("resource", log.getResource());
        map.put("ipAddress", log.getIpAddress() != null ? log.getIpAddress() : "");
        map.put("status", log.getStatus());
        map.put("details", log.getDetails() != null ? log.getDetails() : "");
        return map;
    }

    private String csvCell(Object value) {
        String str = value == null ? "" : String.valueOf(value);
        if (!str.isEmpty()) {
            char first = str.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                str = "'" + str;
            }
        }
        return "\"" + str.replace("\"", "\"\"") + "\"";
    }
}
