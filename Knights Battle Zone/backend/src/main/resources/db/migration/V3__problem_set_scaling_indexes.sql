-- MySQL 8.0-compatible idempotent index creation (guarded if tables are created in later baseline migration)

SET @contests_table_exists := (
    SELECT COUNT(*)
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name = 'contests'
);
SET @idx_contests_title_exists := (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'contests'
      AND index_name = 'idx_contests_title_lookup'
);
SET @ddl_contests_title := IF(
    @contests_table_exists = 1 AND @idx_contests_title_exists = 0,
    'CREATE INDEX idx_contests_title_lookup ON contests (title)',
    'SELECT 1'
);
PREPARE stmt_contests_title FROM @ddl_contests_title;
EXECUTE stmt_contests_title;
DEALLOCATE PREPARE stmt_contests_title;

SET @problems_table_exists := (
    SELECT COUNT(*)
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name = 'problems'
);
SET @idx_problems_diff_exists := (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'problems'
      AND index_name = 'idx_problems_contest_difficulty_id'
);
SET @ddl_problems_diff := IF(
    @problems_table_exists = 1 AND @idx_problems_diff_exists = 0,
    'CREATE INDEX idx_problems_contest_difficulty_id ON problems (contest_id, difficulty, id)',
    'SELECT 1'
);
PREPARE stmt_problems_diff FROM @ddl_problems_diff;
EXECUTE stmt_problems_diff;
DEALLOCATE PREPARE stmt_problems_diff;

SET @idx_problems_title_exists := (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'problems'
      AND index_name = 'idx_problems_contest_title_lookup'
);
SET @ddl_problems_title := IF(
    @problems_table_exists = 1 AND @idx_problems_title_exists = 0,
    'CREATE INDEX idx_problems_contest_title_lookup ON problems (contest_id, title)',
    'SELECT 1'
);
PREPARE stmt_problems_title FROM @ddl_problems_title;
EXECUTE stmt_problems_title;
DEALLOCATE PREPARE stmt_problems_title;
