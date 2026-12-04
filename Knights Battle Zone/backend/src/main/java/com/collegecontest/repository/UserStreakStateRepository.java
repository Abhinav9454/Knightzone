package com.collegecontest.repository;

import com.collegecontest.model.UserStreakState;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserStreakStateRepository extends JpaRepository<UserStreakState, Long> {
    List<UserStreakState> findByLastFreezeDateGreaterThanEqual(LocalDate date);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM UserStreakState s WHERE s.userId = :userId")
    Optional<UserStreakState> findByIdForUpdate(@Param("userId") Long userId);
}
