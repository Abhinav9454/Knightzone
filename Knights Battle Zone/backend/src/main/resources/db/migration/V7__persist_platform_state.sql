-- Persist problem bookmarks, contest certificates, problem discussions, audit logs,
-- system config, user streak state, and ensure integrity/team tables exist.

CREATE TABLE IF NOT EXISTS problem_bookmarks (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    problem_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_bookmark_user_problem UNIQUE (user_id, problem_id),
    KEY idx_bookmark_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contest_certificates (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    user_id BIGINT NOT NULL,
    contest_id BIGINT NOT NULL,
    recipient_name VARCHAR(255) NOT NULL,
    recipient_email VARCHAR(255) NOT NULL,
    contest_title VARCHAR(255) NOT NULL,
    participant_rank INT NOT NULL,
    score DOUBLE NOT NULL,
    issue_date VARCHAR(32) NOT NULL,
    signature_hash VARCHAR(128) NOT NULL,
    issuer VARCHAR(255) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_cert_uuid UNIQUE (uuid),
    CONSTRAINT uk_cert_user_contest UNIQUE (user_id, contest_id),
    KEY idx_cert_uuid (uuid),
    KEY idx_cert_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problem_discussions (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    problem_id BIGINT NOT NULL,
    user_id BIGINT NULL,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    code_snippet TEXT NULL,
    language VARCHAR(64) NOT NULL,
    author_name VARCHAR(255) NOT NULL,
    author_role VARCHAR(100) NOT NULL,
    college VARCHAR(255) NULL,
    votes INT NOT NULL DEFAULT 1,
    accepted BIT(1) NOT NULL DEFAULT b'0',
    tags_csv VARCHAR(500) NULL,
    replies_count INT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    KEY idx_disc_problem_votes (problem_id, votes)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problem_discussion_votes (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    discussion_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    vote_delta INT NOT NULL,
    CONSTRAINT uk_disc_vote_user UNIQUE (discussion_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    created_at DATETIME(6) NOT NULL,
    actor_email VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL,
    resource VARCHAR(255) NOT NULL,
    ip_address VARCHAR(64) NULL,
    status VARCHAR(32) NOT NULL,
    details TEXT NULL,
    KEY idx_audit_created (created_at),
    KEY idx_audit_action (action)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_configs (
    config_key VARCHAR(100) NOT NULL PRIMARY KEY,
    config_value TEXT NOT NULL,
    last_modified_by VARCHAR(255) NULL,
    updated_at DATETIME(6) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_streak_state (
    user_id BIGINT NOT NULL PRIMARY KEY,
    freeze_count INT NOT NULL DEFAULT 2,
    last_freeze_date DATE NULL,
    longest_streak INT NOT NULL DEFAULT 0,
    updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS teams (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_members (
    team_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    PRIMARY KEY (team_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_contest_scores (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    team_id BIGINT NOT NULL,
    contest_id BIGINT NOT NULL,
    total_score DOUBLE NOT NULL DEFAULT 0,
    bonus_awarded DOUBLE NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS review_flags (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    submission_id BIGINT NOT NULL,
    reason VARCHAR(255) NULL,
    status VARCHAR(255) NULL,
    reviewer_id BIGINT NULL,
    notes LONGTEXT NULL,
    created_at DATETIME(6) NULL,
    updated_at DATETIME(6) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS suspicious_activities (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    contest_id BIGINT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    score DOUBLE NOT NULL,
    details TEXT NULL,
    created_at DATETIME(6) NOT NULL,
    resolved BIT(1) NOT NULL DEFAULT b'0'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS late_burst_flags (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    contest_id BIGINT NULL,
    user_id BIGINT NULL,
    recent_count INT NULL,
    earlier_average DOUBLE NULL,
    factor DOUBLE NULL,
    created_at DATETIME(6) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS submission_snippet_matches (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    submission_id BIGINT NOT NULL,
    snippet_id BIGINT NOT NULL,
    match_percentage DOUBLE NULL,
    created_at DATETIME(6) NULL
) ENGINE=InnoDB;
