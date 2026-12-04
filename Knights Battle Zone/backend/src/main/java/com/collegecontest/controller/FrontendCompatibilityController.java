package com.collegecontest.controller;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.model.Submission;
import com.collegecontest.model.User;
import com.collegecontest.models.placement.Job;
import com.collegecontest.repositories.placement.JobRepository;
import com.collegecontest.repository.ContestParticipantRepository;
import com.collegecontest.repository.ContestRepository;
import com.collegecontest.repository.SubmissionRepository;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.review.ReviewFlag;
import com.collegecontest.review.ReviewFlagRepository;
import com.collegecontest.service.AuditLogService;
import com.collegecontest.suspicious.model.SuspiciousActivity;
import com.collegecontest.suspicious.repository.SuspiciousActivityRepository;
import com.collegecontest.team.model.Team;
import com.collegecontest.team.model.TeamContestScore;
import com.collegecontest.team.model.TeamMember;
import com.collegecontest.team.repository.TeamContestScoreRepository;
import com.collegecontest.team.repository.TeamMemberRepository;
import com.collegecontest.team.repository.TeamRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("")
public class FrontendCompatibilityController {

    private static final String TEAM_CAPTAIN_ROLE = "Captain";
    private static final String TEAM_MEMBER_ROLE = "Member";
    private static final String ACTION_DISMISS = "DISMISS";
    private static final String ACTION_DISQUALIFY = "DISQUALIFY";
    private static final String ACTION_DISQUALIFIED = "DISQUALIFIED";
    private static final String ACTION_APPROVE = "APPROVE";
    private static final String ACTION_APPROVED = "APPROVED";
    private static final String STATUS_REVIEWED = "REVIEWED";
    private static final String STATUS_DISMISSED = "DISMISSED";
    private static final String STATUS_RESOLVED = "RESOLVED";
    private static final String STATUS_INVESTIGATING = "INVESTIGATING";
    private static final String STATUS_PENDING = "PENDING";
    private static final String INVESTIGATING_MARKER = "[INVESTIGATING]";
    private static final int CALENDAR_LOOKBACK_DAYS = 90;

    private final UserRepository userRepository;
    private final ContestRepository contestRepository;
    private final ContestParticipantRepository contestParticipantRepository;
    private final SubmissionRepository submissionRepository;
    private final ReviewFlagRepository reviewFlagRepository;
    private final SuspiciousActivityRepository suspiciousActivityRepository;
    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final TeamContestScoreRepository teamContestScoreRepository;
    private final JobRepository jobRepository;
    private final AuditLogService auditLogService;

    public FrontendCompatibilityController(
            UserRepository userRepository,
            ContestRepository contestRepository,
            ContestParticipantRepository contestParticipantRepository,
            SubmissionRepository submissionRepository,
            ReviewFlagRepository reviewFlagRepository,
            SuspiciousActivityRepository suspiciousActivityRepository,
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            TeamContestScoreRepository teamContestScoreRepository,
            JobRepository jobRepository,
            AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.contestRepository = contestRepository;
        this.contestParticipantRepository = contestParticipantRepository;
        this.submissionRepository = submissionRepository;
        this.reviewFlagRepository = reviewFlagRepository;
        this.suspiciousActivityRepository = suspiciousActivityRepository;
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.teamContestScoreRepository = teamContestScoreRepository;
        this.jobRepository = jobRepository;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/activity/calendar")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getActivityCalendar() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Long userId = null;
        if (auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken)) {
            User user = userRepository.findByEmail(auth.getName()).orElse(null);
            if (user != null) {
                userId = user.getId();
            }
        }

        Map<String, Integer> countsByDate = new HashMap<>();
        if (userId != null) {
            LocalDateTime since = LocalDateTime.now().minusDays(CALENDAR_LOOKBACK_DAYS);
            List<Object[]> dailyCounts = submissionRepository.countDailySubmissionsByUserId(userId, since);
            if (dailyCounts != null) {
                for (Object[] row : dailyCounts) {
                    if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                        countsByDate.put(row[0].toString(), ((Number) row[1]).intValue());
                    }
                }
            }
        }

        List<Map<String, Object>> out = new ArrayList<>(CALENDAR_LOOKBACK_DAYS);
        for (int dayOffset = CALENDAR_LOOKBACK_DAYS - 1; dayOffset >= 0; dayOffset--) {
            LocalDate date = LocalDate.now().minusDays(dayOffset);
            int count = countsByDate.getOrDefault(date.toString(), 0);
            out.add(Map.of("date", date.toString(), "count", count));
        }
        return out;
    }

    @GetMapping("/integrity/flagged")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<FlaggedPayload> getFlagged() {
        List<ReviewFlag> flags = reviewFlagRepository
                .findAll(PageRequest.of(0, 200, Sort.by(Sort.Direction.DESC, "createdAt")))
                .getContent();
        if (flags.isEmpty()) {
            return List.of();
        }

        Set<Long> submissionIds = new HashSet<>();
        for (ReviewFlag f : flags) {
            if (f.getSubmissionId() != null) {
                submissionIds.add(f.getSubmissionId());
            }
        }
        Map<Long, Submission> submissionMap = new HashMap<>();
        for (Submission sub : submissionRepository.findAllById(submissionIds)) {
            submissionMap.put(sub.getId(), sub);
        }

        List<FlaggedPayload> out = new ArrayList<>(flags.size());
        for (ReviewFlag f : flags) {
            Submission sub = submissionMap.get(f.getSubmissionId());
            Long uid = sub != null && sub.getUser() != null ? sub.getUser().getId() : null;
            String username = (sub != null && sub.getUser() != null)
                    ? (sub.getUser().getName() != null ? sub.getUser().getName() : sub.getUser().getEmail())
                    : "Unknown";
            String status = f.getStatus() != null ? f.getStatus() : STATUS_PENDING;
            String detectedAt = f.getCreatedAt() != null ? f.getCreatedAt().toString() : "";
            out.add(new FlaggedPayload(
                    f.getId(),
                    f.getSubmissionId(),
                    uid,
                    username,
                    f.getReason() != null ? f.getReason() : "Flagged for integrity review",
                    STATUS_PENDING.equalsIgnoreCase(status) ? "HIGH" : "MEDIUM",
                    status,
                    detectedAt
            ));
        }
        return out;
    }

    @PostMapping("/integrity/{id}/review")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reviewIntegrity(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        String action = body == null
                ? STATUS_REVIEWED
                : body.getOrDefault("action", STATUS_REVIEWED).trim().toUpperCase();
        String nextStatus = switch (action) {
            case ACTION_DISMISS, STATUS_DISMISSED -> STATUS_DISMISSED;
            case ACTION_DISQUALIFY, ACTION_DISQUALIFIED -> ACTION_DISQUALIFIED;
            case ACTION_APPROVE, ACTION_APPROVED -> ACTION_APPROVED;
            default -> STATUS_REVIEWED;
        };
        updateReviewFlagStatus(id, nextStatus);
        auditLogService.record("INTEGRITY_REVIEW", "/integrity/" + id + "/review", "SUCCESS", "Set integrity status to " + nextStatus);
    }

    @GetMapping("/dashboard/summary")
    @Transactional(readOnly = true)
    public Map<String, Object> getDashboardSummary() {
        User me = currentUser();
        Long userId = me.getId();
        int rating = safeRating(me.getRating());

        List<Submission> allSubmissions = submissionRepository.findByUserIdWithProblemAndContestOrderBySubmittedAtDesc(userId);
        long contestsParticipated = contestParticipantRepository.countByUserId(userId);
        if (contestsParticipated == 0) {
            contestsParticipated = allSubmissions.stream()
                    .map(Submission::getProblem)
                    .filter(Objects::nonNull)
                    .map(problem -> problem.getContest() == null ? null : problem.getContest().getId())
                    .filter(Objects::nonNull)
                    .distinct()
                    .count();
        }

        long solvedProblems = submissionRepository.countDistinctAcceptedProblemsByUserId(userId);
        long upcomingContests = contestRepository.countByStartTimeAfter(LocalDateTime.now());
        int globalRank = (int) userRepository.countByRatingGreaterThan(rating) + 1;

        List<Map<String, Object>> recentSubmissions = allSubmissions.stream()
                .limit(5)
                .map(submission -> {
                    Map<String, Object> row = new HashMap<>();
                    row.put("id", submission.getId());
                    row.put("problemId", submission.getProblem() != null ? submission.getProblem().getId() : null);
                    row.put("problemTitle", submission.getProblem() != null ? submission.getProblem().getTitle() : "Problem");
                    row.put("userId", userId);
                    row.put("language", submission.getLanguage());
                    row.put("code", "");
                    row.put("status", submission.getStatus());
                    row.put("submittedAt", submission.getSubmittedAt() == null ? LocalDateTime.now().toString() : submission.getSubmittedAt().toString());
                    return row;
                })
                .toList();

        return Map.of(
                "contestsParticipated", contestsParticipated,
                "problemsSolved", solvedProblems,
                "currentRating", rating,
                "globalRank", globalRank,
                "upcomingContests", upcomingContests,
                "recentSubmissions", recentSubmissions);
    }

    @GetMapping("/placement/readiness")
    @Transactional(readOnly = true)
    public Map<String, Object> placementReadiness() {
        User me = currentUser();
        Long userId = me.getId();

        long totalSubmissions = submissionRepository.countByUserId(userId);
        long acceptedSubmissions = submissionRepository.countAcceptedByUserId(userId);
        long uniqueSolved = submissionRepository.countDistinctAcceptedProblemsByUserId(userId);

        Map<String, Long> difficultyCounts = new HashMap<>();
        for (Object[] row : submissionRepository.countAcceptedByDifficulty(userId)) {
            String difficulty = row[0] == null ? "MEDIUM" : row[0].toString().toUpperCase();
            long count = row[1] instanceof Number ? ((Number) row[1]).longValue() : 0L;
            difficultyCounts.put(difficulty, count);
        }

        long easySolved = difficultyCounts.getOrDefault("EASY", 0L);
        long mediumSolved = difficultyCounts.getOrDefault("MEDIUM", 0L);
        long hardSolved = difficultyCounts.getOrDefault("HARD", 0L);

        int rating = safeRating(me.getRating());
        int dataStructures = totalSubmissions == 0 ? 0 : clampPercent((uniqueSolved * 5) + (easySolved * 2) + (mediumSolved * 3));
        int algorithms = totalSubmissions == 0 ? 0 : clampPercent((mediumSolved * 5) + (hardSolved * 8));
        int systemDesign = totalSubmissions == 0 ? 0 : clampPercent((hardSolved * 9) + Math.max(0, (rating - 1200) / 10.0));
        int database = totalSubmissions == 0 ? 0 : clampPercent((acceptedSubmissions * 3) + (mediumSolved * 2));
        int oopConcepts = totalSubmissions == 0 ? 0 : clampPercent((acceptedSubmissions * 2.5) + Math.max(0, (rating - 1000) / 15.0));

        List<Map<String, Object>> topics = List.of(
                Map.of("name", "Data Structures", "mastery", dataStructures, "importance", "HIGH"),
                Map.of("name", "Algorithms", "mastery", algorithms, "importance", "HIGH"),
                Map.of("name", "System Design", "mastery", systemDesign, "importance", "HIGH"),
                Map.of("name", "Database", "mastery", database, "importance", "MEDIUM"),
                Map.of("name", "OOP Concepts", "mastery", oopConcepts, "importance", "MEDIUM"));

        double acceptancePercent = totalSubmissions == 0 ? 0 : (acceptedSubmissions * 100.0 / totalSubmissions);
        List<Job> openJobs = jobRepository.findActiveByStatus(Job.Status.OPEN, LocalDateTime.now());
        Map<String, Job> uniqueCompanyJobs = new LinkedHashMap<>();
        for (Job job : openJobs) {
            String compName = (job.getCompanyName() != null && !job.getCompanyName().isBlank())
                    ? job.getCompanyName().trim()
                    : "Hiring Partner #" + job.getCompanyId();
            uniqueCompanyJobs.putIfAbsent(compName, job);
            if (uniqueCompanyJobs.size() >= 6) {
                break;
            }
        }

        List<Map<String, Object>> companies = new ArrayList<>();
        for (Map.Entry<String, Job> entry : uniqueCompanyJobs.entrySet()) {
            String companyName = entry.getKey();
            Job job = entry.getValue();
            List<String> requiredTopics = inferRequiredTopics(job);
            double topicAvg = computeTopicAverage(requiredTopics, dataStructures, algorithms, systemDesign, database, oopConcepts);
            int match = totalSubmissions == 0 ? 0 : companyMatch(topicAvg, rating, acceptancePercent);
            companies.add(Map.of(
                    "name", companyName,
                    "role", job.getTitle(),
                    "match", match,
                    "requiredTopics", requiredTopics
            ));
        }

        return Map.of(
                "topics", topics,
                "companies", companies,
                "generatedAt", LocalDateTime.now().toString());
    }

    @GetMapping("/review-flags")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public Collection<ReviewFlagPayload> getReviewFlags() {
        List<ReviewFlag> flags = reviewFlagRepository
                .findAll(PageRequest.of(0, 200, Sort.by(Sort.Direction.DESC, "createdAt")))
                .getContent();
        if (flags.isEmpty()) {
            return List.of();
        }

        Set<Long> reviewerIds = new HashSet<>();
        for (ReviewFlag f : flags) {
            if (f.getReviewerId() != null) {
                reviewerIds.add(f.getReviewerId());
            }
        }
        Map<Long, User> reviewerMap = new HashMap<>();
        for (User u : userRepository.findAllById(reviewerIds)) {
            reviewerMap.put(u.getId(), u);
        }

        List<ReviewFlagPayload> out = new ArrayList<>(flags.size());
        for (ReviewFlag f : flags) {
            User reviewer = f.getReviewerId() != null ? reviewerMap.get(f.getReviewerId()) : null;
            out.add(new ReviewFlagPayload(
                    f.getId(),
                    "SUBMISSION",
                    f.getSubmissionId(),
                    f.getReason() != null ? f.getReason() : "Automated integrity check",
                    f.getReviewerId(),
                    reviewer != null ? reviewer.getName() : "System",
                    f.getStatus() != null ? f.getStatus() : STATUS_PENDING,
                    f.getCreatedAt() != null ? f.getCreatedAt().toString() : ""
            ));
        }
        return out;
    }

    @PostMapping("/review-flags/{id}/resolve")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void resolveFlag(@PathVariable Long id) {
        updateReviewFlagStatus(id, STATUS_RESOLVED);
        auditLogService.record("RESOLVE_REVIEW_FLAG", "/review-flags/" + id + "/resolve", "SUCCESS", "Resolved review flag #" + id);
    }

    @PostMapping("/review-flags/{id}/dismiss")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void dismissFlag(@PathVariable Long id) {
        updateReviewFlagStatus(id, STATUS_DISMISSED);
        auditLogService.record("DISMISS_REVIEW_FLAG", "/review-flags/" + id + "/dismiss", "SUCCESS", "Dismissed review flag #" + id);
    }

    @GetMapping("/suspicious")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public Collection<SuspiciousPayload> getSuspicious() {
        List<SuspiciousActivity> activities = suspiciousActivityRepository
                .findAll(PageRequest.of(0, 200, Sort.by(Sort.Direction.DESC, "createdAt")))
                .getContent();
        if (activities.isEmpty()) {
            return List.of();
        }

        Set<Long> userIds = new HashSet<>();
        for (SuspiciousActivity act : activities) {
            userIds.add(act.getUserId());
        }
        Map<Long, User> userMap = new HashMap<>();
        for (User u : userRepository.findAllById(userIds)) {
            userMap.put(u.getId(), u);
        }

        List<SuspiciousPayload> out = new ArrayList<>(activities.size());
        for (SuspiciousActivity act : activities) {
            User u = userMap.get(act.getUserId());
            String username = u != null ? (u.getName() != null ? u.getName() : u.getEmail()) : ("User #" + act.getUserId());
            String severity = (act.getScore() != null && act.getScore() >= 0.75)
                    ? "HIGH"
                    : (act.getScore() != null && act.getScore() >= 0.45 ? "MEDIUM" : "LOW");
            String status = Boolean.TRUE.equals(act.getResolved())
                    ? STATUS_RESOLVED
                    : ((act.getDetails() != null && act.getDetails().contains(INVESTIGATING_MARKER))
                            ? STATUS_INVESTIGATING
                            : "FLAGGED");
            out.add(new SuspiciousPayload(
                    act.getUserId(),
                    username,
                    act.getReason(),
                    severity,
                    act.getCreatedAt() != null ? act.getCreatedAt().toString() : "",
                    status
            ));
        }
        return out;
    }

    @PostMapping("/suspicious/{userId}/investigate")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void investigate(@PathVariable Long userId) {
        List<SuspiciousActivity> activities = suspiciousActivityRepository.findByUserIdAndResolvedFalse(userId);
        for (SuspiciousActivity act : activities) {
            String currentDetails = act.getDetails() == null ? "" : act.getDetails();
            if (!currentDetails.contains(INVESTIGATING_MARKER)) {
                act.setDetails(currentDetails.isBlank() ? INVESTIGATING_MARKER : currentDetails + " " + INVESTIGATING_MARKER);
                suspiciousActivityRepository.save(act);
            }
        }
        auditLogService.record("INVESTIGATE_USER", "/suspicious/" + userId + "/investigate", "SUCCESS", "Initiated investigation on user #" + userId);
    }

    @GetMapping("/teams")
    @Transactional(readOnly = true)
    public Collection<TeamPayload> getTeams() {
        List<Team> allTeams = teamRepository
                .findAll(PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "id")))
                .getContent();
        if (allTeams.isEmpty()) {
            return List.of();
        }

        List<Long> teamIds = allTeams.stream().map(Team::getId).toList();
        List<TeamMember> allMembers = teamMemberRepository.findByTeamIdIn(teamIds);
        Set<Long> memberUserIds = new HashSet<>();
        for (TeamMember tm : allMembers) {
            memberUserIds.add(tm.getUserId());
        }

        Map<Long, User> userMap = new HashMap<>();
        for (User u : userRepository.findAllById(memberUserIds)) {
            userMap.put(u.getId(), u);
        }

        Map<Long, List<TeamMemberPayload>> membersByTeam = new HashMap<>();
        for (TeamMember tm : allMembers) {
            List<TeamMemberPayload> list = membersByTeam.computeIfAbsent(tm.getTeamId(), k -> new ArrayList<>());
            User u = userMap.get(tm.getUserId());
            String memberName = u != null ? (u.getName() != null ? u.getName() : u.getEmail()) : ("User #" + tm.getUserId());
            String role = list.isEmpty() ? TEAM_CAPTAIN_ROLE : TEAM_MEMBER_ROLE;
            list.add(new TeamMemberPayload(tm.getUserId(), memberName, role));
        }

        Map<Long, Double> scoreByTeam = new HashMap<>();
        Map<Long, Integer> contestsByTeam = new HashMap<>();
        for (TeamContestScore tcs : teamContestScoreRepository.findByTeamIdIn(teamIds)) {
            double total = (tcs.getTotalScore() != null ? tcs.getTotalScore() : 0.0)
                    + (tcs.getBonusAwarded() != null ? tcs.getBonusAwarded() : 0.0);
            scoreByTeam.merge(tcs.getTeamId(), total, Double::sum);
            contestsByTeam.merge(tcs.getTeamId(), 1, Integer::sum);
        }

        List<TeamPayload> payloads = new ArrayList<>(allTeams.size());
        for (Team team : allTeams) {
            TeamPayload payload = new TeamPayload();
            payload.id = team.getId();
            payload.name = team.getName();
            payload.members = membersByTeam.getOrDefault(team.getId(), List.of());
            payload.score = (int) Math.round(scoreByTeam.getOrDefault(team.getId(), 0.0));
            payload.contestsPlayed = contestsByTeam.getOrDefault(team.getId(), 0);
            payloads.add(payload);
        }
        return payloads;
    }

    @PostMapping("/teams")
    @Transactional
    public TeamPayload createTeam(@RequestBody Map<String, String> body) {
        String name = body == null ? "New Team" : body.getOrDefault("name", "New Team").trim();
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Team name is required");
        }

        User me = currentUser();
        Team team = new Team();
        team.setName(name);
        Team saved = teamRepository.save(team);

        TeamMember captain = new TeamMember();
        captain.setTeamId(saved.getId());
        captain.setUserId(me.getId());
        teamMemberRepository.save(captain);

        TeamPayload payload = new TeamPayload();
        payload.id = saved.getId();
        payload.name = saved.getName();
        payload.score = 0;
        payload.contestsPlayed = 0;
        payload.members = List.of(new TeamMemberPayload(me.getId(), me.getName(), TEAM_CAPTAIN_ROLE));
        return payload;
    }

    @PostMapping("/teams/{id}/invite")
    @Transactional
    public void inviteTeamMember(@PathVariable Long id, @RequestBody Map<String, Long> body) {
        User me = currentUser();
        Team team = teamRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found"));
        List<TeamMember> existingMembers = teamMemberRepository.findByTeamId(team.getId());
        boolean isAdmin = SecurityUtils.isCurrentUserAdmin();
        boolean isTeamCaptain = !existingMembers.isEmpty() && Objects.equals(existingMembers.get(0).getUserId(), me.getId());
        if (!isAdmin && !isTeamCaptain) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the team captain or an admin can invite members");
        }

        Long userId = body == null ? null : body.get("userId");
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "userId required");
        }

        userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        boolean exists = existingMembers
                .stream()
                .anyMatch(member -> Objects.equals(member.getUserId(), userId));
        if (!exists) {
            TeamMember member = new TeamMember();
            member.setTeamId(team.getId());
            member.setUserId(userId);
            teamMemberRepository.save(member);
        }
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null
                || !auth.isAuthenticated()
                || auth instanceof AnonymousAuthenticationToken
                || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private int safeRating(Integer rating) {
        return rating == null ? 0 : rating;
    }

    private int clampPercent(double value) {
        return (int) Math.max(0, Math.min(100, Math.round(value)));
    }

    private List<String> inferRequiredTopics(Job job) {
        String text = ((job.getTitle() != null ? job.getTitle() : "") + " "
                + (job.getDescription() != null ? job.getDescription() : "") + " "
                + (job.getEligibilityCriteria() != null ? job.getEligibilityCriteria() : "")).toLowerCase();

        List<String> matched = new ArrayList<>();
        if (text.contains("algorithm") || text.contains("dsa") || text.contains("competitive")) {
            matched.add("Algorithms");
        }
        if (text.contains("data structure") || text.contains("sde") || text.contains("backend") || text.contains("software")) {
            matched.add("Data Structures");
        }
        if (text.contains("system") || text.contains("distributed") || text.contains("architect") || text.contains("cloud")) {
            matched.add("System Design");
        }
        if (text.contains("sql") || text.contains("database") || text.contains("mysql") || text.contains("data")) {
            matched.add("Database");
        }
        if (text.contains("java") || text.contains("oop") || text.contains("object")) {
            matched.add("OOP Concepts");
        }
        if (matched.isEmpty()) {
            matched.add("Data Structures");
            matched.add("Algorithms");
            matched.add("Database");
        }
        return matched.stream().distinct().limit(3).toList();
    }

    private double computeTopicAverage(
            List<String> topics,
            int dataStructures,
            int algorithms,
            int systemDesign,
            int database,
            int oopConcepts) {
        double sum = 0;
        for (String topic : topics) {
            sum += switch (topic) {
                case "Data Structures" -> dataStructures;
                case "Algorithms" -> algorithms;
                case "System Design" -> systemDesign;
                case "Database" -> database;
                default -> oopConcepts;
            };
        }
        return topics.isEmpty() ? 0 : sum / topics.size();
    }

    private int companyMatch(double weightedTopicScore, int rating, double acceptancePercent) {
        double ratingBoost = Math.max(0, rating - 1000) / 30.0;
        double acceptanceBoost = acceptancePercent * 0.15;
        return clampPercent(weightedTopicScore + ratingBoost + acceptanceBoost);
    }

    private void updateReviewFlagStatus(Long id, String status) {
        ReviewFlag flag = reviewFlagRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review flag not found"));
        flag.setStatus(status);
        flag.setUpdatedAt(LocalDateTime.now());
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken)) {
            userRepository.findByEmail(auth.getName()).ifPresent(u -> flag.setReviewerId(u.getId()));
        }
        reviewFlagRepository.save(flag);
    }

    private static class FlaggedPayload {
        public Long id;
        public Long submissionId;
        public Long userId;
        public String username;
        public String reason;
        public String severity;
        public String status;
        public String detectedAt;

        public FlaggedPayload(Long id, Long submissionId, Long userId, String username, String reason, String severity, String status, String detectedAt) {
            this.id = id;
            this.submissionId = submissionId;
            this.userId = userId;
            this.username = username;
            this.reason = reason;
            this.severity = severity;
            this.status = status;
            this.detectedAt = detectedAt;
        }
    }

    private static class TeamPayload {
        public Long id;
        public String name;
        public List<TeamMemberPayload> members;
        public int score;
        public int contestsPlayed;
    }

    private static class TeamMemberPayload {
        public Long userId;
        public String name;
        public String role;

        public TeamMemberPayload(Long userId, String name, String role) {
            this.userId = userId;
            this.name = name;
            this.role = role;
        }
    }

    private static class ReviewFlagPayload {
        public Long id;
        public String type;
        public Long targetId;
        public String reason;
        public Long reportedBy;
        public String reporterName;
        public String status;
        public String createdAt;

        public ReviewFlagPayload(Long id, String type, Long targetId, String reason, Long reportedBy, String reporterName, String status, String createdAt) {
            this.id = id;
            this.type = type;
            this.targetId = targetId;
            this.reason = reason;
            this.reportedBy = reportedBy;
            this.reporterName = reporterName;
            this.status = status;
            this.createdAt = createdAt;
        }
    }

    private static class SuspiciousPayload {
        public Long userId;
        public String username;
        public String reason;
        public String severity;
        public String detectedAt;
        public String status;

        public SuspiciousPayload(Long userId, String username, String reason, String severity, String detectedAt, String status) {
            this.userId = userId;
            this.username = username;
            this.reason = reason;
            this.severity = severity;
            this.detectedAt = detectedAt;
            this.status = status;
        }
    }
}
