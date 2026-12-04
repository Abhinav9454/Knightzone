package com.collegecontest.voting;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/votes")
public class VotingController {

    private final VotingService votingService;
    private final UserRepository userRepository;

    public VotingController(VotingService votingService, UserRepository userRepository) {
        this.votingService = votingService;
        this.userRepository = userRepository;
    }

    @PostMapping
    public ResponseEntity<Void> vote(@RequestBody VoteRequest req) {
        Long actingUserId = SecurityUtils.requireCurrentUser(userRepository).getId();
        votingService.vote(actingUserId, req.getTargetType(), req.getTargetId(), req.getValue());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{targetType}/{targetId}")
    public ResponseEntity<Integer> getNet(@PathVariable String targetType, @PathVariable Long targetId) {
        return ResponseEntity.ok(votingService.getNetVotes(targetType, targetId));
    }

    public static class VoteRequest {
        private Long userId;
        private String targetType;
        private Long targetId;
        private int value;

        public Long getUserId() {
            return userId;
        }

        public String getTargetType() {
            return targetType;
        }

        public Long getTargetId() {
            return targetId;
        }

        public int getValue() {
            return value;
        }
    }
}
