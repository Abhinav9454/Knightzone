package com.collegecontest.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "problem_bookmarks",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_bookmark_user_problem", columnNames = {"user_id", "problem_id"})
        },
        indexes = {
                @Index(name = "idx_bookmark_user", columnList = "user_id")
        }
)
@Data
@NoArgsConstructor
public class ProblemBookmark {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "problem_id", nullable = false)
    private Long problemId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    public ProblemBookmark(Long userId, Long problemId) {
        this.userId = userId;
        this.problemId = problemId;
        this.createdAt = LocalDateTime.now();
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
