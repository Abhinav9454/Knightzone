-- Store authored community challenge/editorial submission metadata alongside contribution points.

CREATE TABLE IF NOT EXISTS contribution_submissions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    contribution_id BIGINT NULL,
    user_id BIGINT NULL,
    type VARCHAR(64) NULL,
    title VARCHAR(255) NULL,
    difficulty VARCHAR(32) NULL,
    category VARCHAR(120) NULL,
    description TEXT NULL,
    constraints_text TEXT NULL,
    sample_input TEXT NULL,
    sample_output TEXT NULL,
    solution_code LONGTEXT NULL,
    status VARCHAR(32) NULL,
    created_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    KEY idx_contrib_sub_user (user_id),
    KEY idx_contrib_sub_contrib (contribution_id)
) ENGINE=InnoDB;
