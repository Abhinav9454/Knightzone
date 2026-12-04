package com.collegecontest.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(
        name = "problem_discussion_votes",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_disc_vote_user", columnNames = {"discussion_id", "user_id"})
        }
)
@Data
@NoArgsConstructor
public class ProblemDiscussionVote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "discussion_id", nullable = false)
    private Long discussionId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "vote_delta", nullable = false)
    private Integer voteDelta;

    public ProblemDiscussionVote(Long discussionId, Long userId, Integer voteDelta) {
        this.discussionId = discussionId;
        this.userId = userId;
        this.voteDelta = voteDelta;
    }
}
