package com.collegecontest.controller;

import com.collegecontest.model.ProblemBookmark;
import com.collegecontest.model.User;
import com.collegecontest.repository.ProblemBookmarkRepository;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/bookmarks")
public class BookmarkController {

    private final UserRepository userRepository;
    private final ProblemBookmarkRepository bookmarkRepository;

    public BookmarkController(
            UserRepository userRepository,
            ProblemBookmarkRepository bookmarkRepository) {
        this.userRepository = userRepository;
        this.bookmarkRepository = bookmarkRepository;
    }

    private Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            return null;
        }
        return userRepository.findByEmail(auth.getName()).map(User::getId).orElse(null);
    }

    @GetMapping("/problems")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getBookmarkedProblems() {
        Long userId = currentUserId();
        if (userId == null) {
            return ResponseEntity.ok(Map.of("bookmarkedProblemIds", Collections.emptyList(), "count", 0));
        }
        List<Long> ids = bookmarkRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(ProblemBookmark::getProblemId)
                .toList();
        return ResponseEntity.ok(Map.of(
                "userId", userId,
                "bookmarkedProblemIds", ids,
                "count", ids.size()
        ));
    }

    @PostMapping({"/toggle/{problemId}", "/toggle"})
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleBookmark(
            @PathVariable(required = false) Long problemId,
            @RequestBody(required = false) Map<String, Object> body,
            @RequestParam(required = false) Long id) {
        Long targetId = problemId;
        if (targetId == null && id != null) targetId = id;
        if (targetId == null && body != null && body.get("problemId") != null) {
            try {
                targetId = Long.valueOf(String.valueOf(body.get("problemId")));
            } catch (NumberFormatException ex) {
                return ResponseEntity.badRequest().body(Map.of("status", "error", "message", "Invalid problemId"));
            }
        }
        if (targetId == null) {
            return ResponseEntity.badRequest().body(Map.of("status", "error", "message", "problemId is required"));
        }

        Long userId = currentUserId();
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("status", "error", "message", "Authentication required"));
        }

        // Serialize concurrent bookmark toggles per user via pessimistic lock on the user row
        userRepository.findByIdForUpdate(userId);

        Optional<ProblemBookmark> existing = bookmarkRepository.findByUserIdAndProblemId(userId, targetId);
        boolean isNowBookmarked;
        if (existing.isPresent()) {
            bookmarkRepository.delete(existing.get());
            isNowBookmarked = false;
        } else {
            bookmarkRepository.save(new ProblemBookmark(userId, targetId));
            isNowBookmarked = true;
        }

        long total = bookmarkRepository.countByUserId(userId);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("status", "success");
        resp.put("problemId", targetId);
        resp.put("bookmarked", isNowBookmarked);
        resp.put("message", isNowBookmarked ? "Problem saved to revision bookmarks." : "Problem removed from bookmarks.");
        resp.put("totalBookmarks", total);

        return ResponseEntity.ok(resp);
    }
}
