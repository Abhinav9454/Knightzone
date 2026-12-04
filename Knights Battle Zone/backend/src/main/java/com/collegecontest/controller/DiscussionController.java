package com.collegecontest.controller;

import com.collegecontest.model.ProblemDiscussion;
import com.collegecontest.model.ProblemDiscussionVote;
import com.collegecontest.model.User;
import com.collegecontest.repository.ProblemDiscussionRepository;
import com.collegecontest.repository.ProblemDiscussionVoteRepository;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/discussions")
public class DiscussionController {

    private final UserRepository userRepository;
    private final ProblemDiscussionRepository discussionRepository;
    private final ProblemDiscussionVoteRepository voteRepository;

    public DiscussionController(
            UserRepository userRepository,
            ProblemDiscussionRepository discussionRepository,
            ProblemDiscussionVoteRepository voteRepository) {
        this.userRepository = userRepository;
        this.discussionRepository = discussionRepository;
        this.voteRepository = voteRepository;
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            return null;
        }
        return userRepository.findByEmail(auth.getName()).orElse(null);
    }

    @GetMapping({"/{problemId}", "/problem/{problemId}"})
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getDiscussionsByProblem(@PathVariable Long problemId) {
        List<ProblemDiscussion> rows = discussionRepository.findByProblemIdOrderByVotesDescCreatedAtDesc(problemId);
        User me = currentUser();
        Map<Long, Integer> userVotes = new HashMap<>();
        if (me != null && !rows.isEmpty()) {
            List<Long> ids = rows.stream().map(ProblemDiscussion::getId).toList();
            for (ProblemDiscussionVote v : voteRepository.findByUserIdAndDiscussionIdIn(me.getId(), ids)) {
                userVotes.put(v.getDiscussionId(), v.getVoteDelta());
            }
        }

        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (ProblemDiscussion d : rows) {
            result.add(toPayload(d, userVotes.getOrDefault(d.getId(), 0)));
        }
        return ResponseEntity.ok(result);
    }

    @PostMapping
    @Transactional
    public ResponseEntity<Map<String, Object>> createDiscussion(@RequestBody Map<String, Object> body) {
        User me = currentUser();
        if (me == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Authentication required to post a discussion."));
        }

        Long problemId;
        try {
            problemId = Long.valueOf(String.valueOf(body.getOrDefault("problemId", 1)));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid problemId");
        }
        String title = String.valueOf(body.getOrDefault("title", "Untitled Solution")).trim();
        String content = String.valueOf(body.getOrDefault("content", "")).trim();
        String codeSnippet = String.valueOf(body.getOrDefault("codeSnippet", ""));
        String language = String.valueOf(body.getOrDefault("language", "Java"));

        List<String> tags = new ArrayList<>();
        Object rawTagsObj = body.get("tags");
        if (rawTagsObj instanceof Collection<?> rawTags) {
            for (Object t : rawTags) {
                tags.add(String.valueOf(t));
            }
        } else {
            tags.add("Solution");
            tags.add(language);
        }

        ProblemDiscussion entity = new ProblemDiscussion();
        entity.setProblemId(problemId);
        entity.setUserId(me.getId());
        entity.setTitle(title.isEmpty() ? "Untitled Solution" : title);
        entity.setContent(content);
        entity.setCodeSnippet(codeSnippet);
        entity.setLanguage(language);
        entity.setAuthorName((me.getName() != null && !me.getName().isBlank()) ? me.getName() : me.getEmail());
        entity.setAuthorRole(me.getRole() != null ? me.getRole().name() : "USER");
        entity.setCollege(me.getCollege() != null ? me.getCollege() : "");
        entity.setVotes(1);
        entity.setAccepted(false);
        entity.setTagsCsv(String.join(",", tags));
        entity.setRepliesCount(0);

        ProblemDiscussion saved = discussionRepository.save(entity);
        voteRepository.save(new ProblemDiscussionVote(saved.getId(), me.getId(), 1));

        return ResponseEntity.ok(toPayload(saved, 1));
    }

    @PostMapping("/{id}/vote")
    @Transactional
    public ResponseEntity<Map<String, Object>> voteDiscussion(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User me = currentUser();
        if (me == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Authentication required to vote."));
        }

        // Acquire row lock on the discussion so concurrent votes serialize cleanly without lost updates
        ProblemDiscussion disc = discussionRepository.findByIdForUpdate(id).orElse(null);
        if (disc == null) {
            return ResponseEntity.notFound().build();
        }

        int requestedDelta;
        try {
            requestedDelta = Integer.parseInt(String.valueOf(body != null ? body.getOrDefault("delta", 1) : 1));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vote delta");
        }
        int normalizedVote = requestedDelta > 0 ? 1 : (requestedDelta < 0 ? -1 : 0);

        Optional<ProblemDiscussionVote> existingVoteOpt = voteRepository.findByDiscussionIdAndUserId(id, me.getId());
        if (existingVoteOpt.isPresent()) {
            if (normalizedVote == 0) {
                voteRepository.delete(existingVoteOpt.get());
            } else {
                ProblemDiscussionVote existingVote = existingVoteOpt.get();
                existingVote.setVoteDelta(normalizedVote);
                voteRepository.save(existingVote);
            }
        } else if (normalizedVote != 0) {
            voteRepository.save(new ProblemDiscussionVote(id, me.getId(), normalizedVote));
        }
        voteRepository.flush();

        // Derive score from persisted votes so clamping to >=0 never drifts on un-downvote
        int updatedVotes = (int) Math.max(0L, voteRepository.sumVoteDeltaByDiscussionId(id));
        disc.setVotes(updatedVotes);
        discussionRepository.save(disc);

        return ResponseEntity.ok(Map.of(
                "status", "success",
                "discussionId", id,
                "updatedVotes", updatedVotes,
                "userVote", normalizedVote
        ));
    }

    private Map<String, Object> toPayload(ProblemDiscussion d, int userVote) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", d.getId());
        item.put("problemId", d.getProblemId());
        item.put("title", d.getTitle());
        item.put("content", d.getContent());
        item.put("codeSnippet", d.getCodeSnippet());
        item.put("language", d.getLanguage());
        item.put("authorName", d.getAuthorName());
        item.put("authorRole", d.getAuthorRole());
        item.put("college", d.getCollege() != null ? d.getCollege() : "");
        item.put("votes", d.getVotes() != null ? d.getVotes() : 0);
        item.put("userVote", userVote);
        item.put("isAccepted", Boolean.TRUE.equals(d.getAccepted()));
        List<String> tags = (d.getTagsCsv() == null || d.getTagsCsv().isBlank())
                ? List.of()
                : Arrays.stream(d.getTagsCsv().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        item.put("tags", tags);
        item.put("createdAt", d.getCreatedAt() != null ? d.getCreatedAt().toString() : "");
        item.put("repliesCount", d.getRepliesCount() != null ? d.getRepliesCount() : 0);
        return item;
    }
}
