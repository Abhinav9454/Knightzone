package com.collegecontest.repository;

import com.collegecontest.model.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findTop500ByOrderByCreatedAtDesc();

    @Query("""
            SELECT a FROM AuditLog a
            WHERE (:action IS NULL OR :action = '' OR UPPER(:action) = 'ALL' OR UPPER(a.action) = UPPER(:action))
              AND (:search IS NULL OR :search = ''
                   OR LOWER(a.actorEmail) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(a.details, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(a.resource) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY a.createdAt DESC
            """)
    List<AuditLog> searchLogs(@Param("search") String search, @Param("action") String action);
}
