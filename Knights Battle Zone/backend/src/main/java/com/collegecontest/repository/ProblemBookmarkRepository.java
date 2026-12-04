package com.collegecontest.repository;

import com.collegecontest.model.ProblemBookmark;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProblemBookmarkRepository extends JpaRepository<ProblemBookmark, Long> {
    List<ProblemBookmark> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<ProblemBookmark> findByUserIdAndProblemId(Long userId, Long problemId);

    long countByUserId(Long userId);
}
