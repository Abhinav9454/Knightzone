package com.collegecontest.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "contest_certificates",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_cert_user_contest", columnNames = {"user_id", "contest_id"})
        },
        indexes = {
                @Index(name = "idx_cert_uuid", columnList = "uuid"),
                @Index(name = "idx_cert_user", columnList = "user_id")
        }
)
@Data
@NoArgsConstructor
public class ContestCertificate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String uuid;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "contest_id", nullable = false)
    private Long contestId;

    @Column(name = "recipient_name", nullable = false)
    private String recipientName;

    @Column(name = "recipient_email", nullable = false)
    private String recipientEmail;

    @Column(name = "contest_title", nullable = false)
    private String contestTitle;

    @Column(name = "participant_rank", nullable = false)
    private Integer participantRank;

    @Column(nullable = false)
    private Double score;

    @Column(name = "issue_date", nullable = false, length = 32)
    private String issueDate;

    @Column(name = "signature_hash", nullable = false, length = 128)
    private String signatureHash;

    @Column(nullable = false)
    private String issuer;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
