package com.collegecontest.contrib;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface ContributionSubmissionRepository extends JpaRepository<ContributionSubmission, Long> {
    List<ContributionSubmission> findByContributionIdIn(Collection<Long> contributionIds);
}
