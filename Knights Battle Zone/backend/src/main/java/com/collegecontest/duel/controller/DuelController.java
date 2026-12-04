package com.collegecontest.duel.controller;

import com.collegecontest.duel.dto.DuelAchievementDTO;
import com.collegecontest.duel.dto.DuelCreateRequest;
import com.collegecontest.duel.dto.DuelDTO;
import com.collegecontest.duel.dto.DuelGameDTO;
import com.collegecontest.duel.dto.DuelLeaderboardEntryDTO;
import com.collegecontest.duel.dto.DuelMatchmakingRequest;
import com.collegecontest.duel.dto.DuelMatchQualityDTO;
import com.collegecontest.duel.dto.DuelAdvancedLeaderboardEntryDTO;
import com.collegecontest.duel.dto.DuelFairPlayReportRequest;
import com.collegecontest.duel.dto.DuelFairPlayFlagDTO;
import com.collegecontest.duel.dto.DuelFairPlaySummaryDTO;
import com.collegecontest.duel.dto.IntegrationStatsDTO;
import com.collegecontest.duel.dto.PlatformAnalyticsDTO;
import com.collegecontest.duel.dto.DuelSubmitRequest;
import com.collegecontest.duel.exception.DuelNotFoundException;
import com.collegecontest.duel.service.DuelInsightsService;
import com.collegecontest.duel.service.DuelService;
import com.collegecontest.model.Submission;
import com.collegecontest.model.User;
import com.collegecontest.repository.SubmissionRepository;
import com.collegecontest.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@RestController
@RequestMapping("/duels")
public class DuelController {

    private final DuelService duelService;
    private final DuelInsightsService duelInsightsService;
    private final UserRepository userRepository;
    private final SubmissionRepository submissionRepository;

    public DuelController(
            DuelService duelService,
            DuelInsightsService duelInsightsService,
            UserRepository userRepository,
            ObjectProvider<SubmissionRepository> submissionRepositoryProvider) {
        this.duelService = duelService;
        this.duelInsightsService = duelInsightsService;
        this.userRepository = userRepository;
        this.submissionRepository = submissionRepositoryProvider.getIfAvailable();
    }

    @GetMapping
    public ResponseEntity<List<DuelDTO>> myDuels() {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.getDuelsForUser(currentUserId));
    }

    @GetMapping("/{id:\\d+}")
    public ResponseEntity<DuelDTO> getById(@PathVariable Long id) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.getDuelForUser(id, currentUserId));
    }

    @PostMapping
    public ResponseEntity<DuelDTO> challenge(@RequestBody DuelCreateRequest request) {
        Long currentUserId = currentUserId();
        DuelDTO duel = duelService.challenge(currentUserId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(duel);
    }

    @PostMapping("/rooms/create")
    public ResponseEntity<DuelDTO> createCustomRoom(@RequestBody DuelCreateRequest request) {
        Long currentUserId = currentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(duelService.createCustomRoom(currentUserId, request));
    }

    @PostMapping("/rooms/join")
    public ResponseEntity<DuelDTO> joinCustomRoom(@RequestBody java.util.Map<String, String> body) {
        Long currentUserId = currentUserId();
        String code = body.get("code");
        return ResponseEntity.ok(duelService.joinByInviteCode(currentUserId, code));
    }

    @GetMapping("/rooms/{code}")
    public ResponseEntity<DuelDTO> getRoomByCode(@PathVariable String code) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.getRoomByCode(code, currentUserId));
    }

    @PostMapping("/matchmaking")
    public ResponseEntity<DuelDTO> matchmaking(@RequestBody DuelMatchmakingRequest request) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.joinMatchmaking(currentUserId, request));
    }

    @PostMapping("/{id:\\d+}/accept")
    public ResponseEntity<DuelDTO> accept(@PathVariable Long id) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.accept(id, currentUserId));
    }

    @PostMapping("/{id:\\d+}/decline")
    public ResponseEntity<DuelDTO> decline(@PathVariable Long id) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.decline(id, currentUserId));
    }

    @PostMapping("/{id:\\d+}/submit")
    public ResponseEntity<DuelDTO> submit(@PathVariable Long id, @RequestBody DuelSubmitRequest request) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.submit(id, currentUserId, request));
    }

    @PostMapping("/{id:\\d+}/abandon")
    public ResponseEntity<DuelDTO> abandon(@PathVariable Long id) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelService.abandon(id, currentUserId));
    }

    @GetMapping("/games")
    public ResponseEntity<List<DuelGameDTO>> getGames() {
        currentUserId();
        return ResponseEntity.ok(duelService.getGames());
    }

    @GetMapping("/games/{slug}")
    public ResponseEntity<DuelGameDTO> getGameBySlug(@PathVariable String slug) {
        currentUserId();
        return ResponseEntity.ok(duelService.getGameBySlug(slug));
    }

    @GetMapping("/leaderboard")
    public ResponseEntity<List<DuelLeaderboardEntryDTO>> leaderboard(
            @RequestParam(defaultValue = "all") String game,
            @RequestParam(defaultValue = "10") int limit) {
        currentUserId();
        int safeLimit = Math.max(1, Math.min(limit, 100));
        return ResponseEntity.ok(duelService.getLeaderboard(game, safeLimit));
    }

    @GetMapping("/achievements")
    public ResponseEntity<List<DuelAchievementDTO>> achievements() {
        currentUserId();
        return ResponseEntity.ok(duelService.getAllAchievements());
    }

    @GetMapping("/users/{id}/achievements")
    public ResponseEntity<List<DuelAchievementDTO>> userAchievements(@PathVariable Long id) {
        currentUserId();
        return ResponseEntity.ok(duelService.getUserAchievements(id));
    }

    @GetMapping("/advanced/leaderboard")
    public ResponseEntity<List<DuelAdvancedLeaderboardEntryDTO>> advancedLeaderboard(
            @RequestParam(defaultValue = "20") int limit) {
        currentUserId();
        int safeLimit = Math.max(1, Math.min(limit, 100));
        return ResponseEntity.ok(duelInsightsService.getAdvancedLeaderboard(safeLimit));
    }

    @GetMapping("/advanced/match-quality")
    public ResponseEntity<DuelMatchQualityDTO> matchQuality(
            @RequestParam(required = false) String mode,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) Integer durationSeconds,
            @RequestParam(required = false) Integer maxRatingGap) {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelInsightsService.getMatchQuality(currentUserId, mode, difficulty, durationSeconds, maxRatingGap));
    }

    @GetMapping("/fairplay/summary")
    public ResponseEntity<DuelFairPlaySummaryDTO> fairPlaySummary() {
        Long currentUserId = currentUserId();
        return ResponseEntity.ok(duelInsightsService.getFairPlaySummary(currentUserId));
    }

    @GetMapping("/fairplay/flags")
    public ResponseEntity<List<DuelFairPlayFlagDTO>> flagsForDuel(@RequestParam Long duelId) {
        Long currentUserId = currentUserId();
        if (!com.collegecontest.config.SecurityUtils.isCurrentUserAdmin()) {
            duelService.getDuelForUser(duelId, currentUserId);
        }
        return ResponseEntity.ok(duelInsightsService.getFlagsForDuel(duelId));
    }

    @PostMapping("/fairplay/report")
    public ResponseEntity<DuelFairPlayFlagDTO> reportFairPlay(@RequestBody DuelFairPlayReportRequest request) {
        Long currentUserId = currentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(duelInsightsService.reportFairPlayIssue(currentUserId, request));
    }

    @GetMapping("/analytics/platform")
    public ResponseEntity<PlatformAnalyticsDTO> platformAnalytics() {
        currentUserId();
        return ResponseEntity.ok(duelInsightsService.getPlatformAnalytics());
    }

    @GetMapping("/integrations/{platform}/{username}")
    public ResponseEntity<IntegrationStatsDTO> integrationStats(
            @PathVariable String platform,
            @PathVariable String username) {
        currentUserId();
        if (!List.of("discord", "github").contains(platform.toLowerCase())) {
            throw new IllegalArgumentException("Supported integrations: discord, github");
        }
        return ResponseEntity.ok(duelInsightsService.getIntegrationStats(platform, username));
    }

    @GetMapping("/{id:\\d+}/replay")
    public ResponseEntity<Map<String, Object>> getReplayData(@PathVariable Long id) {
        Long currentUserId = currentUserId();
        DuelDTO duel = duelService.getDuelForUser(id, currentUserId);
        List<Submission> p1Subs = findParticipantSubmissions(duel.getChallengerId(), duel);
        List<Submission> p2Subs = findParticipantSubmissions(duel.getOpponentId(), duel);

        Submission p1Latest = p1Subs.isEmpty() ? null : p1Subs.get(p1Subs.size() - 1);
        Submission p2Latest = p2Subs.isEmpty() ? null : p2Subs.get(p2Subs.size() - 1);

        LocalDateTime anchor = duel.getStartedAt() != null ? duel.getStartedAt() : duel.getCreatedAt();
        List<Submission> timeline = new ArrayList<>(p1Subs);
        timeline.addAll(p2Subs);
        timeline.sort(Comparator.comparing(Submission::getSubmittedAt, Comparator.nullsLast(Comparator.naturalOrder())));

        List<Map<String, Object>> frames = new ArrayList<>();
        String runningP1 = "";
        String runningP2 = "";
        for (Submission sub : timeline) {
            boolean isP1 = sub.getUser() != null && Objects.equals(sub.getUser().getId(), duel.getChallengerId());
            if (isP1) {
                runningP1 = sub.getCode() != null ? sub.getCode() : "";
            } else {
                runningP2 = sub.getCode() != null ? sub.getCode() : "";
            }
            long offsetSec = (anchor != null && sub.getSubmittedAt() != null)
                    ? Math.max(0L, Duration.between(anchor, sub.getSubmittedAt()).getSeconds())
                    : 0L;
            Map<String, Object> frame = new LinkedHashMap<>();
            frame.put("timestamp", offsetSec);
            frame.put("p1Length", runningP1.length());
            frame.put("p2Length", runningP2.length());
            frame.put("p1Code", runningP1);
            frame.put("p2Code", runningP2);
            frame.put("event", (isP1 ? "P1" : "P2") + " submitted (" + sub.getStatus() + ")");
            frames.add(frame);
        }

        Map<String, Object> replay = new LinkedHashMap<>();
        replay.put("duelId", duel.getId());
        replay.put("problemId", duel.getProblemId());
        replay.put("problemTitle", duel.getProblemTitle());
        replay.put("durationSeconds", duel.getDurationSeconds() != null ? duel.getDurationSeconds() : 0);
        replay.put("player1Name", duel.getChallengerName() != null ? duel.getChallengerName() : "Player 1");
        replay.put("player2Name", duel.getOpponentName() != null ? duel.getOpponentName() : "Player 2");
        replay.put("player1Language", p1Latest != null ? p1Latest.getLanguage() : null);
        replay.put("player2Language", p2Latest != null ? p2Latest.getLanguage() : null);
        replay.put("frames", frames);
        replay.put("p1FinalCode", p1Latest != null && p1Latest.getCode() != null ? p1Latest.getCode() : "");
        replay.put("p2FinalCode", p2Latest != null && p2Latest.getCode() != null ? p2Latest.getCode() : "");
        return ResponseEntity.ok(replay);
    }

    @GetMapping("/{id:\\d+}/insights")
    public ResponseEntity<Map<String, Object>> getDuelInsights(@PathVariable Long id) {
        Long currentUserId = currentUserId();
        DuelDTO duel = duelService.getDuelForUser(id, currentUserId);
        List<Submission> p1Subs = findParticipantSubmissions(duel.getChallengerId(), duel);
        List<Submission> p2Subs = findParticipantSubmissions(duel.getOpponentId(), duel);
        LocalDateTime anchor = duel.getStartedAt() != null ? duel.getStartedAt() : duel.getCreatedAt();

        Long p1PassSec = firstAcceptedOffsetSeconds(p1Subs, anchor);
        Long p2PassSec = firstAcceptedOffsetSeconds(p2Subs, anchor);

        List<Submission> timeline = new ArrayList<>(p1Subs);
        timeline.addAll(p2Subs);
        timeline.sort(Comparator.comparing(Submission::getSubmittedAt, Comparator.nullsLast(Comparator.naturalOrder())));

        List<Map<String, Object>> speedGraph = new ArrayList<>();
        int lastP1Chars = 0;
        int lastP2Chars = 0;
        for (Submission sub : timeline) {
            boolean isP1 = sub.getUser() != null && Objects.equals(sub.getUser().getId(), duel.getChallengerId());
            int len = sub.getCode() != null ? sub.getCode().length() : 0;
            if (isP1) {
                lastP1Chars = len;
            } else {
                lastP2Chars = len;
            }
            long offsetSec = (anchor != null && sub.getSubmittedAt() != null)
                    ? Math.max(0L, Duration.between(anchor, sub.getSubmittedAt()).getSeconds())
                    : 0L;
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("time", String.format("%02d:%02d", offsetSec / 60, offsetSec % 60));
            point.put("p1Chars", lastP1Chars);
            point.put("p2Chars", lastP2Chars);
            point.put("event", (isP1 ? "P1" : "P2") + " " + sub.getStatus());
            speedGraph.add(point);
        }

        Map<String, Object> insights = new LinkedHashMap<>();
        insights.put("duelId", duel.getId());
        insights.put("status", duel.getStatus());
        insights.put("timeToFirstPassSecondsP1", p1PassSec);
        insights.put("timeToFirstPassSecondsP2", p2PassSec);
        insights.put("totalSubmissionsP1", p1Subs.size());
        insights.put("totalSubmissionsP2", p2Subs.size());
        insights.put("player1Score", duel.getPlayer1Score());
        insights.put("player2Score", duel.getPlayer2Score());
        insights.put("eloDeltaP1", computeDelta(duel.getPlayer1RatingBefore(), duel.getPlayer1RatingAfter()));
        insights.put("eloDeltaP2", computeDelta(duel.getPlayer2RatingBefore(), duel.getPlayer2RatingAfter()));
        insights.put("winner", duel.getWinner());
        insights.put("winnerId", duel.getWinnerId());
        insights.put("speedComparisonGraph", speedGraph);
        return ResponseEntity.ok(insights);
    }

    private List<Submission> findParticipantSubmissions(Long userId, DuelDTO duel) {
        if (submissionRepository == null || userId == null || userId <= 0 || duel.getProblemId() == null || duel.getProblemId() <= 0) {
            return List.of();
        }
        LocalDateTime startWindow = duel.getStartedAt() != null ? duel.getStartedAt() : duel.getCreatedAt();
        LocalDateTime endWindow = duel.getCompletedAt() != null ? duel.getCompletedAt().plusSeconds(5) : null;
        return submissionRepository.findByUserIdAndProblemIdOrderBySubmittedAtDesc(userId, duel.getProblemId()).stream()
                .filter(s -> s.getSubmittedAt() == null || startWindow == null || !s.getSubmittedAt().isBefore(startWindow.minusSeconds(5)))
                .filter(s -> s.getSubmittedAt() == null || endWindow == null || !s.getSubmittedAt().isAfter(endWindow))
                .sorted(Comparator.comparing(Submission::getSubmittedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    private static Long firstAcceptedOffsetSeconds(List<Submission> submissions, LocalDateTime anchor) {
        if (anchor == null) {
            return null;
        }
        return submissions.stream()
                .filter(s -> "ACCEPTED".equalsIgnoreCase(s.getStatus()) && s.getSubmittedAt() != null)
                .findFirst()
                .map(s -> Math.max(0L, Duration.between(anchor, s.getSubmittedAt()).getSeconds()))
                .orElse(null);
    }

    private static Integer computeDelta(Integer before, Integer after) {
        return (before != null && after != null) ? (after - before) : null;
    }

    @ExceptionHandler(DuelNotFoundException.class)
    public ResponseEntity<String> handleNotFound(DuelNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ex.getMessage());
    }

    @ExceptionHandler({IllegalArgumentException.class, IllegalStateException.class})
    public ResponseEntity<String> handleInvalidRequest(RuntimeException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ex.getMessage());
    }

    private Long currentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        String email = authentication.getName();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return user.getId();
    }
}
