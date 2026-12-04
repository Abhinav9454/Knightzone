-- Ensure coding problem-set contests are always marked as practice mode.
-- This prevents contest timer rules from being applied on problem-set runs/submits.
SET @v5_contests_exists := (
    SELECT COUNT(*)
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name = 'contests'
);
SET @v5_update_problem_set_mode := IF(
    @v5_contests_exists = 1,
    'UPDATE contests SET mode = ''PROBLEM_SET'' WHERE UPPER(TRIM(title)) = ''CODING CORE PROBLEM SET (100)'' AND (mode IS NULL OR UPPER(TRIM(mode)) <> ''PROBLEM_SET'')',
    'SELECT 1'
);
PREPARE stmt_v5_update_problem_set_mode FROM @v5_update_problem_set_mode;
EXECUTE stmt_v5_update_problem_set_mode;
DEALLOCATE PREPARE stmt_v5_update_problem_set_mode;
