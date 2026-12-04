package com.collegecontest.hint.controller;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.hint.dto.HintDTO;
import com.collegecontest.hint.service.HintService;
import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.SystemConfigService;
import jakarta.validation.constraints.NotNull;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/hints")
@Validated
public class HintController {

    private static final Logger log = LoggerFactory.getLogger(HintController.class);

    private final HintService hintService;
    private final UserRepository userRepository;
    private final ObjectProvider<SystemConfigService> systemConfigServiceProvider;

    public HintController(
            HintService hintService,
            UserRepository userRepository,
            ObjectProvider<SystemConfigService> systemConfigServiceProvider) {
        this.hintService = hintService;
        this.userRepository = userRepository;
        this.systemConfigServiceProvider = systemConfigServiceProvider;
    }

    @GetMapping("/problem/{problemId}")
    public ResponseEntity<List<HintDTO>> getHintsForProblem(
            @PathVariable @NotNull Long problemId,
            @RequestParam(required = false) Long userId,
            Authentication authentication) {

        ensureHintsEnabledForCaller();
        Long resolvedUserId = resolveAuthorizedUserId(userId, authentication);
        log.debug("Getting hints for userId={}, problemId={}", resolvedUserId, problemId);

        List<HintDTO> hints = hintService.getAvailableHints(resolvedUserId, problemId);
        return ResponseEntity.ok(hints);
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<HintDTO>> getAllHintsForUser(
            @PathVariable @NotNull Long userId,
            Authentication authentication) {

        ensureHintsEnabledForCaller();
        Long resolvedUserId = resolveAuthorizedUserId(userId, authentication);
        log.debug("Getting all hints for userId={}", resolvedUserId);

        List<HintDTO> hints = hintService.getAllHintsForUser(resolvedUserId);
        return ResponseEntity.ok(hints);
    }

    private void ensureHintsEnabledForCaller() {
        if (SecurityUtils.isCurrentUserAdmin()) {
            return;
        }
        SystemConfigService configService = systemConfigServiceProvider.getIfAvailable();
        if (configService != null && !configService.isAiHintsEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "AI hints are currently disabled by administrator.");
        }
    }

    private Long resolveAuthorizedUserId(Long requestedUserId, Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || "anonymousUser".equalsIgnoreCase(authentication.getName())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        if (SecurityUtils.isCurrentUserAdmin() && requestedUserId != null) {
            return requestedUserId;
        }

        User currentUser = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        if (requestedUserId != null && !currentUser.getId().equals(requestedUserId)) {
            log.warn("Unauthorized hint access attempt: requestedUserId={} by callerUserId={}", requestedUserId, currentUser.getId());
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden");
        }
        return currentUser.getId();
    }
}
