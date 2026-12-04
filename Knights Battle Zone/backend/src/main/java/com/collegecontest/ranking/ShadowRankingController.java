package com.collegecontest.ranking;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/contests/{contestId}/shadow-rankings")
public class ShadowRankingController {

    private final ShadowRankService shadowRankService;
    private final UserRepository userRepository;

    public ShadowRankingController(ShadowRankService shadowRankService, UserRepository userRepository) {
        this.shadowRankService = shadowRankService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<ShadowRankingDTO>> getLeaderboard(@PathVariable Long contestId) {
        return ResponseEntity.ok(shadowRankService.getShadowLeaderboard(contestId));
    }

    @GetMapping("/users/{userId}/shadow-rank")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ShadowRankingDTO> getUserRank(@PathVariable Long contestId, @PathVariable Long userId) {
        Long authorizedUserId = SecurityUtils.resolveSelfOrAdminUserId(userId, userRepository);
        ShadowRankingDTO dto = shadowRankService.getShadowRank(contestId, authorizedUserId);
        if (dto == null)
            return ResponseEntity.notFound().build();
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/compute")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> compute(@PathVariable Long contestId) {
        shadowRankService.computeShadowRanking(contestId);
        return ResponseEntity.accepted().build();
    }
}
