package com.collegecontest.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "problem_discussions",
        indexes = {
                @Index(name = "idx_disc_problem_votes", columnList = "problem_id, votes")
        }
)
@Data
@NoArgsConstructor
public class ProblemDiscussion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "problem_id", nullable = false)
    private Long problemId;

    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "code_snippet", columnDefinition = "TEXT")
    private String codeSnippet;

    @Column(nullable = false, length = 64)
    private String language;

    @Column(name = "author_name", nullable = false)
    private String authorName;

    @Column(name = "author_role", nullable = false, length = 100)
    private String authorRole;

    private String college;

    @Column(nullable = false)
    private Integer votes = 1;

    @Column(nullable = false)
    private Boolean accepted = false;

    @Column(name = "tags_csv", length = 500)
    private String tagsCsv;

    @Column(name = "replies_count", nullable = false)
    private Integer repliesCount = 0;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (votes == null) {
            votes = 1;
        }
        if (accepted == null) {
            accepted = false;
        }
        if (repliesCount == null) {
            repliesCount = 0;
        }
    }
}
