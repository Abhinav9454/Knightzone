package com.collegecontest.controller;

import com.collegecontest.model.User;
import com.collegecontest.model.UserStreakState;
import com.collegecontest.repository.SubmissionRepository;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.repository.UserStreakStateRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/streaks")
public class StreakController {

    private static final Logger log = LoggerFactory.getLogger(StreakController.class);

    private final UserRepository userRepository;
    private final SubmissionRepository submissionRepository;
    private final UserStreakStateRepository streakStateRepository;

    public StreakController(
            UserRepository userRepository,
            SubmissionRepository submissionRepository,
            UserStreakStateRepository streakStateRepository) {
        this.userRepository = userRepository;
        this.submissionRepository = submissionRepository;
        this.streakStateRepository = streakStateRepository;
    }

    private Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            return null;
        }
        return userRepository.findByEmail(auth.getName()).map(User::getId).orElse(null);
    }

    @GetMapping("/my")
    @Transactional
    public ResponseEntity<Map<String, Object>> getMyStreak() {
        Long userId = currentUserId();
        if (userId == null) {
            return ResponseEntity.ok(Map.of(
                    "currentStreak", 0,
                    "longestStreak", 0,
                    "freezeCount", 0,
                    "freezeActiveToday", false,
                    "todayCompleted", false,
                    "activityHeatmap", Collections.emptyList(),
                    "milestones", Collections.emptyList()
            ));
        }

        UserStreakState state = streakStateRepository.findById(userId)
                .orElseGet(() -> streakStateRepository.save(new UserStreakState(userId)));

        int freezeCount = state.getFreezeCount() != null ? state.getFreezeCount() : 0;
        LocalDate today = LocalDate.now();
        boolean freezeActiveToday = today.equals(state.getLastFreezeDate());

        Map<String, Integer> countsByDate = new HashMap<>();
        try {
            LocalDateTime since = LocalDateTime.now().minusDays(365);
            List<Object[]> dailyCounts = submissionRepository.countDailySubmissionsByUserId(userId, since);
            if (dailyCounts != null) {
                for (Object[] row : dailyCounts) {
                    if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                        countsByDate.put(row[0].toString(), ((Number) row[1]).intValue());
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("Failed to count daily submissions for streak userId={}: {}", userId, ex.getMessage());
        }

        boolean todaySolved = countsByDate.getOrDefault(today.toString(), 0) > 0;
        int currentStreak = calculateStreak(countsByDate.keySet(), state.getLastFreezeDate(), today);
        int longestStreak = Math.max(currentStreak, state.getLongestStreak() != null ? state.getLongestStreak() : 0);

        if (state.getLongestStreak() == null || longestStreak > state.getLongestStreak()) {
            state.setLongestStreak(longestStreak);
            streakStateRepository.save(state);
        }

        List<Map<String, Object>> activityHeatmap = new ArrayList<>();
        for (int i = 364; i >= 0; i--) {
            LocalDate date = today.minusDays(i);
            int count = countsByDate.getOrDefault(date.toString(), 0);
            int level = count == 0 ? 0 : (count <= 1 ? 1 : (count <= 3 ? 2 : (count <= 5 ? 3 : 4)));

            Map<String, Object> day = new HashMap<>();
            day.put("date", date.format(DateTimeFormatter.ISO_DATE));
            day.put("count", count);
            day.put("level", level);
            activityHeatmap.add(day);
        }

        List<Map<String, Object>> milestones = List.of(
                Map.of("days", 3, "title", "Apprentice Knight", "achieved", currentStreak >= 3, "reward", "50 XP"),
                Map.of("days", 7, "title", "7-Day Warrior", "achieved", currentStreak >= 7, "reward", "100 XP + 1 Freeze Shield"),
                Map.of("days", 14, "title", "Fortnight Champion", "achieved", currentStreak >= 14, "reward", "250 XP + Flame Crest"),
                Map.of("days", 30, "title", "Monthly Grandmaster", "achieved", currentStreak >= 30, "reward", "500 XP + Diamond Badge"),
                Map.of("days", 100, "title", "Century Legend", "achieved", currentStreak >= 100, "reward", "2000 XP + Mythic Cape")
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("userId", userId);
        resp.put("currentStreak", currentStreak);
        resp.put("longestStreak", longestStreak);
        resp.put("freezeCount", freezeCount);
        resp.put("freezeActiveToday", freezeActiveToday);
        resp.put("todayCompleted", todaySolved);
        resp.put("activityHeatmap", activityHeatmap);
        resp.put("milestones", milestones);

        return ResponseEntity.ok(resp);
    }

    @PostMapping("/freeze")
    @Transactional
    public ResponseEntity<Map<String, Object>> activateFreeze() {
        Long userId = currentUserId();
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("status", "error", "message", "Authentication required"));
        }

        // Lock the user row first so first-time or concurrent freeze activations serialize per user
        userRepository.findByIdForUpdate(userId);
        UserStreakState state = streakStateRepository.findByIdForUpdate(userId)
                .orElseGet(() -> new UserStreakState(userId));

        int inventory = state.getFreezeCount() != null ? state.getFreezeCount() : 0;
        LocalDate today = LocalDate.now();
        if (today.equals(state.getLastFreezeDate())) {
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Streak Freeze Shield is already active for today.",
                    "remainingFreezes", inventory,
                    "freezeActiveToday", true
            ));
        }

        if (inventory <= 0) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "No freeze shields remaining in your inventory. Solve daily problems to earn more shields!"
            ));
        }

        state.setFreezeCount(inventory - 1);
        state.setLastFreezeDate(today);
        streakStateRepository.save(state);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("status", "success");
        resp.put("message", "Streak Freeze Shield activated successfully! Your streak is safely guarded for today.");
        resp.put("remainingFreezes", state.getFreezeCount());
        resp.put("freezeActiveToday", true);

        return ResponseEntity.ok(resp);
    }

    @GetMapping("/leaderboard")
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getStreakLeaderboard(@RequestParam(defaultValue = "10") int limit) {
        LocalDate today = LocalDate.now();
        LocalDateTime since = LocalDateTime.now().minusDays(365);
        int safeLimit = Math.max(1, Math.min(limit, 100));

        Map<Long, Set<String>> userActiveDates = new HashMap<>();
        try {
            List<Object[]> rows = submissionRepository.findDistinctActiveDatesSince(since);
            if (rows != null) {
                for (Object[] row : rows) {
                    if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                        Long uid = ((Number) row[0]).longValue();
                        userActiveDates.computeIfAbsent(uid, k -> new HashSet<>()).add(row[1].toString());
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("Failed to fetch distinct active dates for streak leaderboard: {}", ex.getMessage());
        }

        Map<Long, LocalDate> freezeDates = new HashMap<>();
        for (UserStreakState state : streakStateRepository.findByLastFreezeDateGreaterThanEqual(today.minusDays(365))) {
            if (state.getLastFreezeDate() != null) {
                freezeDates.put(state.getUserId(), state.getLastFreezeDate());
            }
        }

        Set<Long> candidateUserIds = new LinkedHashSet<>(userActiveDates.keySet());
        candidateUserIds.addAll(freezeDates.keySet());

        List<User> candidateUsers = candidateUserIds.isEmpty()
                ? userRepository.findAll(PageRequest.of(0, safeLimit, Sort.by(Sort.Direction.DESC, "rating"))).getContent()
                : userRepository.findAllById(candidateUserIds);

        List<UserStreakEntry> ranked = new ArrayList<>(candidateUsers.size());
        for (User u : candidateUsers) {
            Set<String> dates = userActiveDates.getOrDefault(u.getId(), Collections.emptySet());
            int streak = calculateStreak(dates, freezeDates.get(u.getId()), today);
            int rating = u.getRating() != null ? u.getRating() : 0;
            ranked.add(new UserStreakEntry(u, streak, rating));
        }

        ranked.sort((a, b) -> {
            int cmp = Integer.compare(b.streak, a.streak);
            return cmp != 0 ? cmp : Integer.compare(b.rating, a.rating);
        });

        int resultCount = Math.min(safeLimit, ranked.size());
        List<Map<String, Object>> board = new ArrayList<>(resultCount);
        for (int i = 0; i < resultCount; i++) {
            UserStreakEntry item = ranked.get(i);
            User u = item.user;
            int streak = item.streak;
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("rank", i + 1);
            entry.put("userId", u.getId());
            entry.put("name", u.getName() != null ? u.getName() : u.getUsername());
            entry.put("streakDays", streak);
            entry.put("badge", streak >= 100 ? "Century Knight" : (streak >= 14 ? "Streak Champion" : (streak >= 1 ? "Consistent" : "Starting Out")));
            board.add(entry);
        }

        return ResponseEntity.ok(board);
    }

    private int calculateStreak(Set<String> activeDates, LocalDate freezeDate, LocalDate today) {
        if ((activeDates == null || activeDates.isEmpty()) && freezeDate == null) {
            return 0;
        }
        Set<String> safeDates = activeDates == null ? Collections.emptySet() : activeDates;
        boolean todaySolved = safeDates.contains(today.toString());
        int streak = todaySolved ? 1 : 0;

        for (int i = 1; i <= 365; i++) {
            LocalDate d = today.minusDays(i);
            if (safeDates.contains(d.toString())) {
                streak++;
            } else if (d.equals(freezeDate)) {
                continue;
            } else {
                break;
            }
        }
        return streak;
    }

    private record UserStreakEntry(User user, int streak, int rating) {
    }
}
