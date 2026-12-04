package com.collegecontest.repository;

import com.collegecontest.model.ContestCertificate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ContestCertificateRepository extends JpaRepository<ContestCertificate, Long> {
    Optional<ContestCertificate> findByUuid(String uuid);

    Optional<ContestCertificate> findByUserIdAndContestId(Long userId, Long contestId);
}
