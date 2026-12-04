package com.collegecontest.repository;

import com.collegecontest.model.ProblemDiscussion;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProblemDiscussionRepository extends JpaRepository<ProblemDiscussion, Long> {
    List<ProblemDiscussion> findByProblemIdOrderByVotesDescCreatedAtDesc(Long problemId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM ProblemDiscussion d WHERE d.id = :id")
    Optional<ProblemDiscussion> findByIdForUpdate(@Param("id") Long id);
}
