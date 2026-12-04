package com.collegecontest.config;

import com.collegecontest.service.SystemConfigService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * Blocks non-admin API traffic with 503 Service Unavailable while maintenanceMode is active.
 */
public class MaintenanceModeFilter extends OncePerRequestFilter {

    private static final Set<String> ALLOWED_PATHS = Set.of(
            "/auth/login",
            "/auth/google",
            "/auth/refresh",
            "/auth/logout",
            "/auth/me",
            "/health",
            "/actuator/health",
            "/system/public-config"
    );

    private final SystemConfigService systemConfigService;

    public MaintenanceModeFilter(SystemConfigService systemConfigService) {
        this.systemConfigService = systemConfigService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        if ("OPTIONS".equalsIgnoreCase(request.getMethod()) || SecurityUtils.isCurrentUserAdmin()) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = normalizePath(request);
        if (isAllowedDuringMaintenance(path) || !systemConfigService.isMaintenanceMode()) {
            filterChain.doFilter(request, response);
            return;
        }

        response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(
                "{\"status\":503,\"code\":\"MAINTENANCE_MODE\",\"message\":\"Platform is currently under scheduled maintenance. Please try again shortly.\"}");
    }

    private boolean isAllowedDuringMaintenance(String path) {
        if (ALLOWED_PATHS.contains(path)) {
            return true;
        }
        return path.startsWith("/admin/") || path.equals("/admin");
    }

    private String normalizePath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String ctx = request.getContextPath();
        if (ctx != null && !ctx.isEmpty() && uri.startsWith(ctx)) {
            uri = uri.substring(ctx.length());
        }
        return uri;
    }
}
