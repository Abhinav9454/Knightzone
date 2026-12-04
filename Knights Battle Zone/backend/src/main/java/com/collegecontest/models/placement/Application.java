package com.collegecontest.models.placement;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "placement_applications")
public class Application {
    public enum Status {
        APPLIED,
        SHORTLISTED,
        REJECTED,
        SELECTED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long jobId;
    private Long studentId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 32)
    private Status status = Status.APPLIED;

    private LocalDateTime appliedDate;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String comments;

    @PrePersist
    void onCreate() {
        if (appliedDate == null) {
            appliedDate = LocalDateTime.now();
        }
    }
}
