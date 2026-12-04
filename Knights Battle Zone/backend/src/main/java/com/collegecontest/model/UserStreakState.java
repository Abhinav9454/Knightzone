package com.collegecontest.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_streak_state")
@Data
@NoArgsConstructor
public class UserStreakState {

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "freeze_count", nullable = false)
    private Integer freezeCount = 2;

    @Column(name = "last_freeze_date")
    private LocalDate lastFreezeDate;

    @Column(name = "longest_streak", nullable = false)
    private Integer longestStreak = 0;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public UserStreakState(Long userId) {
        this.userId = userId;
        this.freezeCount = 2;
        this.longestStreak = 0;
        this.updatedAt = LocalDateTime.now();
    }

    @PrePersist
    @PreUpdate
    void onSave() {
        updatedAt = LocalDateTime.now();
    }
}
