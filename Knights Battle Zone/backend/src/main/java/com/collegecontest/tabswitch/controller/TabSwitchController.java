package com.collegecontest.tabswitch.controller;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.SystemConfigService;
import com.collegecontest.tabswitch.service.TabSwitchService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/contests", "/proctoring"})
public class TabSwitchController {

    private final TabSwitchService tabSwitchService;
    private final UserRepository userRepository;
    private final ObjectProvider<SystemConfigService> systemConfigServiceProvider;

    public TabSwitchController(
            TabSwitchService tabSwitchService,
            UserRepository userRepository,
            ObjectProvider<SystemConfigService> systemConfigServiceProvider) {
        this.tabSwitchService = tabSwitchService;
        this.userRepository = userRepository;
        this.systemConfigServiceProvider = systemConfigServiceProvider;
    }

    @PostMapping("/{contestId}/tab-switch")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> logSwitch(@PathVariable Long contestId) {
        User current = currentUser();
        tabSwitchService.logSwitch(current.getId(), contestId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{contestId}/tab-switch-count")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Integer> getCount(
            @PathVariable Long contestId,
            @RequestParam(required = false) Long userId) {
        User current = currentUser();
        Long targetUserId = (userId != null && SecurityUtils.isCurrentUserAdmin()) ? userId : current.getId();
        int c = tabSwitchService.countSwitches(targetUserId, contestId);
        return ResponseEntity.ok(c);
    }

    @PostMapping("/events")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> logProctoringEvent(@RequestBody(required = false) Map<String, Object> event) {
        if (event == null || event.get("contestId") == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "contestId is required");
        }
        Long contestId;
        try {
            contestId = Long.valueOf(String.valueOf(event.get("contestId")));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid contestId");
        }

        User current = currentUser();
        tabSwitchService.logSwitch(current.getId(), contestId);
        int currentCount = tabSwitchService.countSwitches(current.getId(), contestId);
        SystemConfigService configService = systemConfigServiceProvider.getIfAvailable();
        int strikeLimit = configService != null ? Math.max(1, configService.getStrictProctoringStrikes()) : 3;

        Map<String, Object> res = new HashMap<>();
        res.put("status", "recorded");
        res.put("strikes", currentCount);
        res.put("strikeLimit", strikeLimit);
        res.put("disqualified", currentCount >= strikeLimit);
        res.put("message", currentCount >= strikeLimit
                ? "Candidate disqualified due to " + strikeLimit + "-strike violation."
                : "Warning: strike logged.");
        return ResponseEntity.ok(res);
    }

    @GetMapping({"/contest/{contestId}/violations", "/{contestId}/violations"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getViolations(@PathVariable Long contestId) {
        return ResponseEntity.ok(tabSwitchService.getContestViolations(contestId));
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken
                || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }
}
