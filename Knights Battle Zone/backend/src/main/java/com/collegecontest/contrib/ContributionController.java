package com.collegecontest.contrib;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.contrib.dto.ContributionHistoryDTO;
import com.collegecontest.contrib.dto.ContributionSummaryDTO;
import com.collegecontest.contrib.dto.ContributionTypeInfoDTO;
import com.collegecontest.contrib.dto.ContributorDTO;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/contributions")
public class ContributionController {

    private final ContributionService contributionService;
    private final UserRepository userRepository;

    public ContributionController(ContributionService contributionService, UserRepository userRepository) {
        this.contributionService = contributionService;
        this.userRepository = userRepository;
    }

    @PostMapping
    public ResponseEntity<ContributionHistoryDTO> add(@RequestBody ContributionRequest req) {
        Long targetUserId = SecurityUtils.resolveSelfOrAdminUserId(req.getUserId(), userRepository);
        ContributionHistoryDTO created = contributionService.addContribution(
                targetUserId,
                req.getType(),
                req.getReferenceId(),
                req.getTitle(),
                req.getDifficulty(),
                req.getCategory(),
                req.getDescription(),
                req.getConstraints(),
                req.getSampleInput(),
                req.getSampleOutput(),
                req.getSolutionCode());
        return ResponseEntity.ok(created);
    }

    @GetMapping("/leaderboard")
    public ResponseEntity<List<ContributorDTO>> leaderboard(@RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(contributionService.getLeaderboard(limit));
    }

    @GetMapping("/types")
    public ResponseEntity<List<ContributionTypeInfoDTO>> contributionTypes() {
        return ResponseEntity.ok(contributionService.getContributionTypes());
    }

    @GetMapping("/users/{userId}/index")
    public ResponseEntity<Integer> index(@PathVariable Long userId) {
        return ResponseEntity.ok(contributionService.getContributionIndex(userId));
    }

    @GetMapping("/users/{userId}/summary")
    public ResponseEntity<ContributionSummaryDTO> summary(@PathVariable Long userId) {
        return ResponseEntity.ok(contributionService.getUserSummary(userId));
    }

    @GetMapping("/users/{userId}/history")
    public ResponseEntity<List<ContributionHistoryDTO>> history(
            @PathVariable Long userId,
            @RequestParam(defaultValue = "40") int limit) {
        return ResponseEntity.ok(contributionService.getUserHistory(userId, limit));
    }

    public static class ContributionRequest {
        private Long userId;
        private String type;
        private Long referenceId;
        private String title;
        private String difficulty;
        private String category;
        private String description;
        private String constraints;
        private String sampleInput;
        private String sampleOutput;
        private String solutionCode;

        public Long getUserId() {
            return userId;
        }

        public String getType() {
            return type;
        }

        public void setUserId(Long userId) {
            this.userId = userId;
        }

        public void setType(String type) {
            this.type = type;
        }

        public Long getReferenceId() {
            return referenceId;
        }

        public void setReferenceId(Long referenceId) {
            this.referenceId = referenceId;
        }

        public String getTitle() {
            return title;
        }

        public void setTitle(String title) {
            this.title = title;
        }

        public String getDifficulty() {
            return difficulty;
        }

        public void setDifficulty(String difficulty) {
            this.difficulty = difficulty;
        }

        public String getCategory() {
            return category;
        }

        public void setCategory(String category) {
            this.category = category;
        }

        public String getDescription() {
            return description;
        }

        public void setDescription(String description) {
            this.description = description;
        }

        public String getConstraints() {
            return constraints;
        }

        public void setConstraints(String constraints) {
            this.constraints = constraints;
        }

        public String getSampleInput() {
            return sampleInput;
        }

        public void setSampleInput(String sampleInput) {
            this.sampleInput = sampleInput;
        }

        public String getSampleOutput() {
            return sampleOutput;
        }

        public void setSampleOutput(String sampleOutput) {
            this.sampleOutput = sampleOutput;
        }

        public String getSolutionCode() {
            return solutionCode;
        }

        public void setSolutionCode(String solutionCode) {
            this.solutionCode = solutionCode;
        }
    }
}
