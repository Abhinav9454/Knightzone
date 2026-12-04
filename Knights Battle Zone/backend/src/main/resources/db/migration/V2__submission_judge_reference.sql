-- Persist async judge reference for non-blocking submission flow

-- First, ensure submissions table exists with the full Submission entity schema
CREATE TABLE IF NOT EXISTS submissions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    problem_id BIGINT NOT NULL,
    code LONGTEXT NOT NULL,
    language VARCHAR(255) NOT NULL,
    status VARCHAR(255) NOT NULL,
    output TEXT NULL,
    judge_submission_id VARCHAR(80) NULL,
    execution_time INT NULL,
    time_taken_seconds INT NULL,
    upset_multiplier DOUBLE NULL,
    submitted_at DATETIME(6) NOT NULL,
    readability_score DOUBLE NULL,
    time_complexity VARCHAR(255) NULL,
    space_complexity VARCHAR(255) NULL,
    PRIMARY KEY (id),
    KEY idx_sub_problem_status_time (problem_id, status, submitted_at, id),
    KEY idx_sub_user_status (user_id, status),
    KEY idx_sub_user_time (user_id, submitted_at),
    KEY idx_sub_status_time_problem_user (status, submitted_at, problem_id, user_id)
) ENGINE=InnoDB;

SET @col_submissions_judge_submission_ref_exists := (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'submissions'
      AND column_name = 'judge_submission_id'
);
SET @ddl_submissions_judge_submission_ref_col := IF(
    @col_submissions_judge_submission_ref_exists = 0,
    'ALTER TABLE submissions ADD COLUMN judge_submission_id VARCHAR(80) NULL',
    'SELECT 1'
);
PREPARE stmt_submissions_judge_submission_ref_col FROM @ddl_submissions_judge_submission_ref_col;
EXECUTE stmt_submissions_judge_submission_ref_col;
DEALLOCATE PREPARE stmt_submissions_judge_submission_ref_col;

SET @idx_submissions_judge_submission_ref_exists := (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'submissions'
      AND index_name = 'idx_submissions_judge_submission_id'
);
SET @ddl_submissions_judge_submission_ref := IF(
    @idx_submissions_judge_submission_ref_exists = 0,
    'CREATE INDEX idx_submissions_judge_submission_id ON submissions(judge_submission_id)',
    'SELECT 1'
);
PREPARE stmt_submissions_judge_submission_ref FROM @ddl_submissions_judge_submission_ref;
EXECUTE stmt_submissions_judge_submission_ref;
DEALLOCATE PREPARE stmt_submissions_judge_submission_ref;
