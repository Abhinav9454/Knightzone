package com.collegecontest.placement;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.placement.dto.PlacementReadinessDTO;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/users/{userId}/placement-readiness")
public class PlacementReadinessController {

    private final PlacementReadinessService service;
    private final UserRepository userRepository;

    public PlacementReadinessController(PlacementReadinessService service, UserRepository userRepository) {
        this.service = service;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<PlacementReadinessDTO> get(@PathVariable Long userId, @RequestParam Long companyId) {
        Long authorizedUserId = SecurityUtils.resolveSelfOrAdminUserId(userId, userRepository);
        PlacementReadinessDTO dto = service.getReadiness(authorizedUserId, companyId);
        return ResponseEntity.ok(dto);
    }
}
