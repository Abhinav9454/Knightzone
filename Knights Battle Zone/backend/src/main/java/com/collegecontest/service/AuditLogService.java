package com.collegecontest.service;

import com.collegecontest.model.AuditLog;
import com.collegecontest.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;

@Service
public class AuditLogService {

    private static final Logger logger = LoggerFactory.getLogger(AuditLogService.class);

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void record(String action, String resource, String status, String details) {
        record(currentActorEmail(), action, resource, status, details);
    }

    public void record(String actorEmail, String action, String resource, String status, String details) {
        try {
            AuditLog log = new AuditLog();
            log.setCreatedAt(LocalDateTime.now());
            log.setActorEmail((actorEmail == null || actorEmail.isBlank()) ? "system" : actorEmail);
            log.setAction(action);
            log.setResource(resource);
            log.setStatus((status == null || status.isBlank()) ? "SUCCESS" : status);
            log.setDetails(details);
            log.setIpAddress(resolveClientIp());
            auditLogRepository.save(log);
        } catch (Exception ex) {
            // Audit persistence must not block primary business flows
            logger.warn("Failed to persist audit log action={} resource={}: {}", action, resource, ex.getMessage());
        }
    }

    private String currentActorEmail() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return "anonymous";
        }
        return auth.getName();
    }

    private String resolveClientIp() {
        try {
            if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
                HttpServletRequest request = attrs.getRequest();
                String remoteAddr = request.getRemoteAddr();
                if (remoteAddr != null && !remoteAddr.isBlank()) {
                    return remoteAddr;
                }
            }
        } catch (Exception ignored) {
        }
        return "internal";
    }
}
