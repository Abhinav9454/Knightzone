package com.collegecontest.resume;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/users/{userId}/resume-strength")
public class ResumeStrengthController {

    private final ResumeStrengthService service;
    private final UserRepository userRepository;

    public ResumeStrengthController(ResumeStrengthService service, UserRepository userRepository) {
        this.service = service;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<ResumeStrengthDTO> get(@PathVariable Long userId) {
        Long authorizedUserId = SecurityUtils.resolveSelfOrAdminUserId(userId, userRepository);
        ResumeStrengthDTO dto = service.getResumeStrength(authorizedUserId);
        return ResponseEntity.ok(dto);
    }
}
