package com.collegecontest.tabswitch.service;

import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.tabswitch.model.TabSwitchLog;
import com.collegecontest.tabswitch.repository.TabSwitchLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class TabSwitchService {

    private final TabSwitchLogRepository repo;
    private final UserRepository userRepository;

    public TabSwitchService(TabSwitchLogRepository repo, UserRepository userRepository) {
        this.repo = repo;
        this.userRepository = userRepository;
    }

    @Transactional
    public void logSwitch(Long userId, Long contestId) {
        TabSwitchLog l = new TabSwitchLog();
        l.setUserId(userId);
        l.setContestId(contestId);
        l.setTimestamp(LocalDateTime.now());
        repo.save(l);
    }

    public int countSwitches(Long userId, Long contestId) {
        long count = repo.countByUserIdAndContestIdAndTimestampBetween(userId, contestId, LocalDateTime.MIN,
                LocalDateTime.MAX);
        return (int) count;
    }

    public boolean shouldPenalize(Long userId, Long contestId, int threshold) {
        return countSwitches(userId, contestId) > threshold;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getContestViolations(Long contestId) {
        List<TabSwitchLog> logs = repo.findByContestIdOrderByTimestampDesc(contestId);
        if (logs.isEmpty()) {
            return List.of();
        }

        Map<Long, Integer> countsByUser = new LinkedHashMap<>();
        Map<Long, LocalDateTime> lastSeenByUser = new HashMap<>();
        for (TabSwitchLog log : logs) {
            countsByUser.merge(log.getUserId(), 1, Integer::sum);
            lastSeenByUser.putIfAbsent(log.getUserId(), log.getTimestamp());
        }

        Map<Long, User> usersById = new HashMap<>();
        for (User u : userRepository.findAllById(countsByUser.keySet())) {
            usersById.put(u.getId(), u);
        }

        List<Map<String, Object>> out = new ArrayList<>(countsByUser.size());
        for (Map.Entry<Long, Integer> entry : countsByUser.entrySet()) {
            Long uid = entry.getKey();
            int strikes = entry.getValue();
            User u = usersById.get(uid);
            String userName = u != null
                    ? (u.getName() != null && !u.getName().isBlank() ? u.getName() : u.getEmail())
                    : ("User #" + uid);
            String status = strikes >= 3
                    ? "DISQUALIFIED"
                    : (strikes == 2 ? "WARNING_STAGE_2" : "WARNING_STAGE_1");
            LocalDateTime lastTs = lastSeenByUser.get(uid);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", uid);
            row.put("userName", userName);
            row.put("contestId", contestId);
            row.put("strikes", strikes);
            row.put("status", status);
            row.put("lastEvent", "TAB_SWITCH_OR_BLUR");
            row.put("timestamp", lastTs != null ? lastTs.toString() : "");
            out.add(row);
        }
        out.sort((a, b) -> Integer.compare((Integer) b.get("strikes"), (Integer) a.get("strikes")));
        return out;
    }
}
