package com.collegecontest.intercollege;

import com.collegecontest.model.User;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserCollegeRepository extends CrudRepository<User, Long> {
    @Query(value = "SELECT college FROM users WHERE id = :userId", nativeQuery = true)
    String findCollegeNameByUserId(@Param("userId") Long userId);

    @Query(value = "SELECT COUNT(*) FROM users WHERE college IS NOT NULL AND LOWER(TRIM(college)) = LOWER(TRIM(:college))", nativeQuery = true)
    Long countMembersByCollege(@Param("college") String college);

    @Query(value = """
            SELECT TRIM(u.college) AS collegeName,
                   COALESCE(SUM(ps.userPoints), 0) AS totalPoints,
                   COUNT(u.id) AS memberCount
            FROM users u
            LEFT JOIN (
                SELECT fp.user_id, COALESCE(SUM(p.points), 0) AS userPoints
                FROM (
                    SELECT DISTINCT s.user_id, s.problem_id
                    FROM submissions s
                    WHERE s.status = 'ACCEPTED'
                ) fp
                JOIN problems p ON p.id = fp.problem_id
                GROUP BY fp.user_id
            ) ps ON ps.user_id = u.id
            WHERE u.college IS NOT NULL AND TRIM(u.college) <> ''
            GROUP BY TRIM(u.college)
            ORDER BY totalPoints DESC, memberCount DESC, collegeName ASC
            """, nativeQuery = true)
    List<Object[]> aggregateLiveCollegeRankings();
}
