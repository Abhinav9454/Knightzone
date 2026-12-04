package com.collegecontest.repository;

import com.collegecontest.model.ProblemDiscussionVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProblemDiscussionVoteRepository extends JpaRepository<ProblemDiscussionVote, Long> {
    Optional<ProblemDiscussionVote> findByDiscussionIdAndUserId(Long discussionId, Long userId);

    List<ProblemDiscussionVote> findByUserIdAndDiscussionIdIn(Long userId, List<Long> discussionIds);

    @Query("SELECT COALESCE(SUM(v.voteDelta), 0) FROM ProblemDiscussionVote v WHERE v.discussionId = :discussionId")
    long sumVoteDeltaByDiscussionId(@Param("discussionId") Long discussionId);
}
