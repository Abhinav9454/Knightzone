package com.collegecontest.contrib;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "contribution_submissions",
        indexes = {
                @Index(name = "idx_contrib_sub_user", columnList = "user_id"),
                @Index(name = "idx_contrib_sub_contrib", columnList = "contribution_id")
        }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ContributionSubmission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "contribution_id")
    private Long contributionId;

    @Column(name = "user_id")
    private Long userId;

    @Column(length = 64)
    private String type;

    @Column(length = 255)
    private String title;

    @Column(length = 32)
    private String difficulty;

    @Column(length = 120)
    private String category;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "constraints_text", columnDefinition = "TEXT")
    private String constraintsText;

    @Column(name = "sample_input", columnDefinition = "TEXT")
    private String sampleInput;

    @Column(name = "sample_output", columnDefinition = "TEXT")
    private String sampleOutput;

    @Column(name = "solution_code", columnDefinition = "LONGTEXT")
    private String solutionCode;

    @Column(length = 32)
    private String status;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
