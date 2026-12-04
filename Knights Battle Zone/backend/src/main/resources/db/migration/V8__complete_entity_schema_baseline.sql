-- Complete MySQL 8.0 entity schema baseline aligned with JPA entities (ddl-auto: validate)
-- Idempotent for both fresh empty databases and existing databases upgrading from V1..V7.

CREATE TABLE IF NOT EXISTS users (
    id bigint NOT NULL AUTO_INCREMENT,
    admin_expires_at datetime(6),
    ai_last_used_at datetime(6),
    avatar_url LONGTEXT,
    bio varchar(1500),
    college varchar(255),
    created_at datetime(6) NOT NULL,
    date_of_birth datetime(6),
    department varchar(255),
    email varchar(255) NOT NULL,
    email_notifications BIT(1) NOT NULL,
    email_verified BIT(1) NOT NULL,
    github_url varchar(255),
    linkedin_url varchar(255),
    location varchar(255),
    name varchar(255) NOT NULL,
    password varchar(255) NOT NULL,
    phone varchar(255),
    portfolio_url varchar(255),
    privacy_activity varchar(16) NOT NULL,
    privacy_email varchar(16) NOT NULL,
    public_user_id varchar(16),
    push_notifications BIT(1) NOT NULL,
    rating INT NOT NULL,
    role varchar(255) NOT NULL,
    skills_csv varchar(2000),
    timezone varchar(255),
    twitter_url varchar(255),
    two_factor_enabled BIT(1) NOT NULL,
    updated_at datetime(6) NOT NULL,
    username varchar(100),
    PRIMARY KEY (id),
    KEY idx_users_email (email),
    KEY idx_users_username (username),
    KEY idx_users_public_user_id (public_user_id),
    KEY idx_users_college (college),
    KEY idx_users_department (department),
    KEY idx_users_location (location),
    CONSTRAINT UK_6dotkott2kjsp8vw4d0m25fb7 UNIQUE (email),
    CONSTRAINT UK_p3605pm7y1gd0cgsc2w4k4drc UNIQUE (public_user_id),
    CONSTRAINT UK_r43af9ap4edm43mmtq01oddj6 UNIQUE (username)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS clubs (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    description varchar(2000),
    name varchar(120) NOT NULL,
    updated_at datetime(6) NOT NULL,
    visibility varchar(16) NOT NULL,
    owner_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_clubs_visibility (visibility),
    KEY idx_clubs_owner (owner_id),
    CONSTRAINT FKa2uedbqqwplur4u373ijkvleb FOREIGN KEY (owner_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS club_challenges (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    description varchar(2000),
    ends_at datetime(6) NOT NULL,
    frequency varchar(16) NOT NULL,
    starts_at datetime(6) NOT NULL,
    status varchar(16) NOT NULL,
    title varchar(160) NOT NULL,
    club_id bigint NOT NULL,
    created_by bigint,
    PRIMARY KEY (id),
    KEY idx_club_challenges_club (club_id),
    KEY idx_club_challenges_status (status),
    CONSTRAINT FKbog9rgx0ox5uqwrljjbr0f91a FOREIGN KEY (club_id) REFERENCES clubs (id),
    CONSTRAINT FKjux76ixy44i5hqxrwbmjmo1q5 FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contests (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    description TEXT,
    duration_minutes INT,
    end_time datetime(6) NOT NULL,
    mode varchar(255),
    start_time datetime(6) NOT NULL,
    title varchar(255) NOT NULL,
    updated_at datetime(6) NOT NULL,
    created_by_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_contests_start_time (start_time),
    KEY idx_contests_mode (mode),
    KEY idx_contests_title_lookup (title),
    CONSTRAINT FK6nqcigvocbjh5py2cgvgt7oea FOREIGN KEY (created_by_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problems (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    description TEXT,
    difficulty varchar(255) NOT NULL,
    difficulty_weight DOUBLE,
    input_format TEXT,
    output_format TEXT,
    points INT NOT NULL,
    sample_input TEXT,
    sample_output TEXT,
    test_cases LONGTEXT,
    time_limit_seconds INT,
    title varchar(255) NOT NULL,
    updated_at datetime(6) NOT NULL,
    contest_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_problems_difficulty (difficulty),
    KEY idx_problems_contest (contest_id),
    KEY idx_problems_contest_difficulty_id (contest_id, difficulty, id),
    KEY idx_problems_contest_title_lookup (contest_id, title),
    CONSTRAINT FKpa9waom3ntotn7gpm2spnsow5 FOREIGN KEY (contest_id) REFERENCES contests (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS submissions (
    id bigint NOT NULL AUTO_INCREMENT,
    code LONGTEXT NOT NULL,
    execution_time INT,
    judge_submission_id varchar(80),
    language varchar(255) NOT NULL,
    output TEXT,
    readability_score DOUBLE,
    space_complexity varchar(255),
    status varchar(255) NOT NULL,
    submitted_at datetime(6) NOT NULL,
    time_complexity varchar(255),
    time_taken_seconds INT,
    upset_multiplier DOUBLE,
    problem_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_sub_problem_status_time (problem_id, status, submitted_at, id),
    KEY idx_sub_user_status (user_id, status),
    KEY idx_sub_user_time (user_id, submitted_at),
    KEY idx_sub_status_time_problem_user (status, submitted_at, problem_id, user_id),
    KEY idx_submissions_judge_submission_id (judge_submission_id),
    CONSTRAINT FKj5kbdqokftgx992cx24x3s583 FOREIGN KEY (problem_id) REFERENCES problems (id),
    CONSTRAINT FK760bgu69957phd7hax608jdms FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quizzes (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    description TEXT,
    duration_minutes INT NOT NULL,
    end_time datetime(6) NOT NULL,
    is_active BIT(1) NOT NULL,
    start_time datetime(6) NOT NULL,
    title varchar(255) NOT NULL,
    updated_at datetime(6),
    created_by_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_quizzes_start_time (start_time),
    KEY idx_quizzes_is_active (is_active),
    KEY idx_quizzes_created_at (created_at),
    CONSTRAINT FKjeag10s919er9dgw4pj1bi8yy FOREIGN KEY (created_by_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS questions (
    id bigint NOT NULL AUTO_INCREMENT,
    points INT NOT NULL,
    text TEXT NOT NULL,
    quiz_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT FKn3gvco4b0kewxc0bywf1igfms FOREIGN KEY (quiz_id) REFERENCES quizzes (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS options (
    id bigint NOT NULL AUTO_INCREMENT,
    is_correct BIT(1) NOT NULL,
    text TEXT NOT NULL,
    question_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT FK5bmv46so2y5igt9o9n9w4fh6y FOREIGN KEY (question_id) REFERENCES questions (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id bigint NOT NULL AUTO_INCREMENT,
    score INT NOT NULL,
    submitted_at datetime(6) NOT NULL,
    total_points INT NOT NULL,
    quiz_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_quiz_attempt_user_quiz UNIQUE (user_id, quiz_id),
    CONSTRAINT FKfwipvfipnnwsoacoyv5k7fbxc FOREIGN KEY (quiz_id) REFERENCES quizzes (id),
    CONSTRAINT FKpj4a9hw0iv1mo1ut6rppg594u FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS answers (
    id bigint NOT NULL AUTO_INCREMENT,
    is_correct BIT(1) NOT NULL,
    question_id bigint NOT NULL,
    quiz_attempt_id bigint NOT NULL,
    selected_option_id bigint,
    PRIMARY KEY (id),
    CONSTRAINT FK3erw1a3t0r78st8ty27x6v3g1 FOREIGN KEY (question_id) REFERENCES questions (id),
    CONSTRAINT FKrgawtufstibmh6l9l4b3dxqoq FOREIGN KEY (quiz_attempt_id) REFERENCES quiz_attempts (id),
    CONSTRAINT FKp4m2qoh4fod5rv9umta5ypb80 FOREIGN KEY (selected_option_id) REFERENCES options (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interviews (
    id bigint NOT NULL AUTO_INCREMENT,
    certificate_url varchar(255),
    chat_transcript TEXT,
    communication_score DOUBLE,
    confidence_score DOUBLE,
    created_at datetime(6),
    difficulty varchar(32),
    duration_minutes INT,
    feedback TEXT,
    interview_type varchar(32),
    interviewer_id bigint,
    interviewer_name varchar(255),
    mastery_track_id varchar(80),
    mastery_track_title varchar(180),
    meeting_link varchar(255),
    mode varchar(32),
    negative_marking BIT(1),
    overall_score DOUBLE,
    problem_solving_score DOUBLE,
    question_data LONGTEXT,
    recommendations TEXT,
    recording_url varchar(255),
    scheduled_time datetime(6),
    session_id varchar(32) NOT NULL,
    status varchar(255),
    strengths TEXT,
    strict_mode BIT(1),
    technical_score DOUBLE,
    topics TEXT,
    updated_at datetime(6),
    user_id bigint NOT NULL,
    user_name varchar(255),
    weaknesses TEXT,
    PRIMARY KEY (id),
    CONSTRAINT UK_regcxo2ydpet0099sbgy4w7qh UNIQUE (session_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interview_problems (
    problem_id bigint NOT NULL,
    order_index INT,
    interview_id bigint NOT NULL,
    PRIMARY KEY (interview_id, problem_id),
    CONSTRAINT FKpscnlfqwbst7r6mrhc6e9vb7r FOREIGN KEY (interview_id) REFERENCES interviews (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS live_chat_conversations (
    id bigint NOT NULL AUTO_INCREMENT,
    category varchar(64),
    closed_at datetime(6),
    created_at datetime(6) NOT NULL,
    joined_at datetime(6),
    last_message_at datetime(6) NOT NULL,
    priority varchar(16) NOT NULL,
    source_page varchar(255),
    status varchar(16) NOT NULL,
    summary varchar(1200),
    updated_at datetime(6) NOT NULL,
    assigned_agent_id bigint,
    requester_user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_live_chat_conv_status (status),
    KEY idx_live_chat_conv_requester (requester_user_id),
    KEY idx_live_chat_conv_agent (assigned_agent_id),
    KEY idx_live_chat_conv_last_message (last_message_at),
    KEY idx_live_chat_conv_created (created_at),
    CONSTRAINT FKluobndn676tx9l6aajfumdupa FOREIGN KEY (assigned_agent_id) REFERENCES users (id),
    CONSTRAINT FKo0py60vbh8arnynwo4cjv3jo9 FOREIGN KEY (requester_user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS live_chat_messages (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    message_text varchar(2000) NOT NULL,
    message_type varchar(32) NOT NULL,
    read_at datetime(6),
    sender_type varchar(16) NOT NULL,
    conversation_id bigint NOT NULL,
    sender_user_id bigint,
    PRIMARY KEY (id),
    KEY idx_live_chat_msg_conversation (conversation_id),
    KEY idx_live_chat_msg_created (created_at),
    KEY idx_live_chat_msg_sender_user (sender_user_id),
    CONSTRAINT FK1h06ii78vvsf8xugbumrxc78s FOREIGN KEY (conversation_id) REFERENCES live_chat_conversations (id),
    CONSTRAINT FKn7k5nvjdf0y1dk210vtk3q7ff FOREIGN KEY (sender_user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS live_chat_feedback (
    id bigint NOT NULL AUTO_INCREMENT,
    comment varchar(1000),
    created_at datetime(6) NOT NULL,
    rating INT NOT NULL,
    conversation_id bigint NOT NULL,
    submitted_by_user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_live_chat_feedback_conversation (conversation_id),
    KEY idx_live_chat_feedback_submitted_by (submitted_by_user_id),
    CONSTRAINT uk_live_chat_feedback_conversation_user UNIQUE (conversation_id, submitted_by_user_id),
    CONSTRAINT FKppwr3iduowddt2bitp51o4v77 FOREIGN KEY (conversation_id) REFERENCES live_chat_conversations (id),
    CONSTRAINT FK9axym8uu1akxd291gmt6s8uia FOREIGN KEY (submitted_by_user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS adaptive_problems (
    id bigint NOT NULL AUTO_INCREMENT,
    category varchar(255) NOT NULL,
    created_at datetime(6),
    description varchar(255) NOT NULL,
    difficulty DOUBLE NOT NULL,
    memory_limit INT,
    sample_input varchar(255),
    sample_output varchar(255),
    time_limit INT,
    title varchar(255) NOT NULL,
    updated_at datetime(6),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
    id bigint NOT NULL AUTO_INCREMENT,
    action varchar(100) NOT NULL,
    actor_email varchar(255) NOT NULL,
    created_at datetime(6) NOT NULL,
    details TEXT,
    ip_address varchar(64),
    resource varchar(255) NOT NULL,
    status varchar(32) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_audit_created (created_at),
    KEY idx_audit_action (action)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS badges (
    id bigint NOT NULL AUTO_INCREMENT,
    description varchar(255),
    image_url varchar(255),
    name varchar(255),
    trigger_type varchar(255),
    trigger_value INT,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS battles (
    id bigint NOT NULL AUTO_INCREMENT,
    end_time datetime(6),
    problem_id bigint,
    start_time datetime(6),
    status varchar(255),
    user1_id bigint,
    user2_id bigint,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS club_challenge_attempts (
    id bigint NOT NULL AUTO_INCREMENT,
    accuracy DOUBLE NOT NULL,
    attempted_at datetime(6) NOT NULL,
    points DOUBLE NOT NULL,
    wpm DOUBLE NOT NULL,
    club_challenge_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_challenge_attempt_challenge (club_challenge_id),
    KEY idx_challenge_attempt_user (user_id),
    CONSTRAINT FKm0e5ihr40em2ahughm3ht12iv FOREIGN KEY (club_challenge_id) REFERENCES club_challenges (id),
    CONSTRAINT FKh2qg6m34hmsu9rrvv4kd1pb56 FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS club_members (
    id bigint NOT NULL AUTO_INCREMENT,
    joined_at datetime(6) NOT NULL,
    muted_until datetime(6),
    role varchar(16) NOT NULL,
    club_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_club_members_user (user_id),
    KEY idx_club_members_club (club_id),
    CONSTRAINT uk_club_member UNIQUE (club_id, user_id),
    CONSTRAINT FKbwqgge4dgaaxukg2hytd9enhp FOREIGN KEY (club_id) REFERENCES clubs (id),
    CONSTRAINT FKrhejy2k7mkjakkwdckyps1jfo FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS club_messages (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    deleted BIT(1) NOT NULL,
    message varchar(2000) NOT NULL,
    club_id bigint NOT NULL,
    sender_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_club_messages_club (club_id),
    KEY idx_club_messages_sender (sender_id),
    CONSTRAINT FKic58l68ee19i7gvsre42q7kk5 FOREIGN KEY (club_id) REFERENCES clubs (id),
    CONSTRAINT FKqkm8q1x3887ydl682uagyt2co FOREIGN KEY (sender_id) REFERENCES users (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS club_posts (
    id bigint NOT NULL AUTO_INCREMENT,
    content varchar(4000) NOT NULL,
    created_at datetime(6) NOT NULL,
    deleted BIT(1) NOT NULL,
    title varchar(160) NOT NULL,
    updated_at datetime(6) NOT NULL,
    author_id bigint NOT NULL,
    club_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_club_posts_club (club_id),
    KEY idx_club_posts_author (author_id),
    CONSTRAINT FKldmts7hprdmkritepmboea4k FOREIGN KEY (author_id) REFERENCES users (id),
    CONSTRAINT FKglw7sjsnw2xdh01h9wvw4ysq7 FOREIGN KEY (club_id) REFERENCES clubs (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS college (
    id bigint NOT NULL,
    name varchar(255),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS college_rankings (
    id bigint NOT NULL AUTO_INCREMENT,
    college_id bigint,
    last_updated datetime(6),
    `month` date,
    `rank` INT,
    total_score DOUBLE,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS company_requirements (
    id bigint NOT NULL AUTO_INCREMENT,
    company_id bigint NOT NULL,
    required_mastery DOUBLE NOT NULL,
    topic_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contest_certificates (
    id bigint NOT NULL AUTO_INCREMENT,
    contest_id bigint NOT NULL,
    contest_title varchar(255) NOT NULL,
    created_at datetime(6) NOT NULL,
    issue_date varchar(32) NOT NULL,
    issuer varchar(255) NOT NULL,
    participant_rank INT NOT NULL,
    recipient_email varchar(255) NOT NULL,
    recipient_name varchar(255) NOT NULL,
    score DOUBLE NOT NULL,
    signature_hash varchar(128) NOT NULL,
    user_id bigint NOT NULL,
    uuid varchar(64) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_cert_uuid (uuid),
    KEY idx_cert_user (user_id),
    CONSTRAINT uk_cert_user_contest UNIQUE (user_id, contest_id),
    CONSTRAINT UK_dfywiwuqb1xa2jaw5jli86xf4 UNIQUE (uuid)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contest_participants (
    contest_id bigint NOT NULL,
    user_id bigint NOT NULL,
    attempt_end_time datetime(6),
    attempt_start_time datetime(6),
    eliminated BIT(1) NOT NULL,
    registered_at datetime(6),
    total_score DOUBLE,
    PRIMARY KEY (contest_id, user_id),
    KEY idx_cp_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contributions (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    points INT,
    reference_id bigint,
    type varchar(255),
    user_id bigint,
    PRIMARY KEY (id),
    KEY idx_contrib_user (user_id),
    KEY idx_contrib_user_created (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS duel_fair_play_flags (
    id bigint NOT NULL AUTO_INCREMENT,
    analysis_details varchar(1200),
    created_at datetime(6) NOT NULL,
    duel_id bigint NOT NULL,
    flag_type varchar(40) NOT NULL,
    reason varchar(240) NOT NULL,
    reported_user_id bigint NOT NULL,
    reporter_user_id bigint NOT NULL,
    severity varchar(16) NOT NULL,
    status varchar(24) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_duel_flag_duel (duel_id),
    KEY idx_duel_flag_reported_user (reported_user_id),
    KEY idx_duel_flag_status (status),
    KEY idx_duel_flag_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS duels (
    id bigint NOT NULL AUTO_INCREMENT,
    completed_at datetime(6),
    created_at datetime(6) NOT NULL,
    difficulty varchar(255) NOT NULL,
    duel_date date NOT NULL,
    duration_seconds INT NOT NULL,
    game_data LONGTEXT,
    invite_code varchar(255),
    mode varchar(255) NOT NULL,
    player1_completed BIT(1) NOT NULL,
    player1_rating_after INT,
    player1_rating_before INT,
    player1_score DOUBLE,
    player2_completed BIT(1) NOT NULL,
    player2_rating_after INT,
    player2_rating_before INT,
    player2_score DOUBLE,
    problem_id bigint NOT NULL,
    started_at datetime(6),
    status varchar(255) NOT NULL,
    user1_id bigint NOT NULL,
    user2_id bigint NOT NULL,
    winner_id bigint,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS github_contributions (
    id bigint NOT NULL AUTO_INCREMENT,
    commits INT NOT NULL,
    forks INT NOT NULL,
    languages_json TEXT,
    last_updated datetime(6) NOT NULL,
    repo_name varchar(255) NOT NULL,
    stars INT NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_github_contrib_user (user_id),
    KEY idx_github_contrib_updated (last_updated),
    CONSTRAINT uk_github_repo_per_user UNIQUE (user_id, repo_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS hints (
    id bigint NOT NULL AUTO_INCREMENT,
    hint_text TEXT NOT NULL,
    problem_id bigint NOT NULL,
    unlock_condition varchar(255),
    unlock_order INT NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interview_mastery_progress (
    id bigint NOT NULL AUTO_INCREMENT,
    completed_sprints INT,
    created_at datetime(6),
    current_week INT,
    difficulty varchar(32),
    interview_type varchar(32),
    last_session_score DOUBLE,
    last_synced_at datetime(6),
    negative_marking BIT(1),
    planned_sprints_per_week INT,
    question_format varchar(32),
    readiness_score DOUBLE,
    status varchar(32),
    strict_mode BIT(1),
    target_company varchar(120),
    topics TEXT,
    total_sessions_completed INT,
    track_id varchar(80) NOT NULL,
    track_title varchar(180),
    updated_at datetime(6),
    user_id bigint NOT NULL,
    weekly_goal TEXT,
    PRIMARY KEY (id),
    CONSTRAINT uk_mastery_user_track UNIQUE (user_id, track_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interview_questions (
    id bigint NOT NULL AUTO_INCREMENT,
    evaluation_criteria TEXT,
    category varchar(120) NOT NULL,
    company_tag varchar(120),
    correct_answer TEXT,
    created_at datetime(6),
    created_by bigint,
    difficulty varchar(32) NOT NULL,
    estimated_seconds INT,
    expected_complexity varchar(64),
    expected_points TEXT,
    explanation TEXT,
    is_active BIT(1) NOT NULL,
    options_json LONGTEXT,
    question TEXT NOT NULL,
    question_format varchar(32) NOT NULL,
    tags varchar(500),
    type varchar(32) NOT NULL,
    updated_at datetime(6),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS keystroke_logs (
    id bigint NOT NULL AUTO_INCREMENT,
    average_speed DOUBLE,
    created_at datetime(6) NOT NULL,
    intervals LONGTEXT,
    submission_id bigint NOT NULL,
    user_id bigint NOT NULL,
    variance DOUBLE,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS known_snippets (
    id bigint NOT NULL AUTO_INCREMENT,
    snippet_hash varchar(128) NOT NULL,
    snippet_text LONGTEXT,
    source varchar(255),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS late_burst_flags (
    id bigint NOT NULL AUTO_INCREMENT,
    contest_id bigint,
    created_at datetime(6),
    earlier_average DOUBLE,
    factor DOUBLE,
    recent_count INT,
    user_id bigint,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    expires_at datetime(6) NOT NULL,
    token_hash varchar(64) NOT NULL,
    used_at datetime(6),
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_prt_user_id (user_id),
    KEY idx_prt_token_hash (token_hash),
    KEY idx_prt_expires_at (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_applications (
    id bigint NOT NULL AUTO_INCREMENT,
    applied_date datetime(6),
    comments TEXT,
    job_id bigint,
    status varchar(32),
    student_id bigint,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_companies (
    id bigint NOT NULL AUTO_INCREMENT,
    company_name varchar(255) NOT NULL,
    created_at datetime(6),
    description TEXT,
    industry varchar(255),
    updated_at datetime(6),
    user_id bigint NOT NULL,
    website varchar(255),
    PRIMARY KEY (id),
    CONSTRAINT UK_4ef4t8l6j39nvlm5x3ha7fjyk UNIQUE (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_jobs (
    id bigint NOT NULL AUTO_INCREMENT,
    company_id bigint NOT NULL,
    company_name varchar(255),
    deadline datetime(6),
    description TEXT,
    eligibility_criteria TEXT,
    location varchar(255),
    posted_date datetime(6),
    salary varchar(255),
    status varchar(32),
    title varchar(255) NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_notifications (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    is_read BIT(1),
    message TEXT,
    type varchar(255),
    user_id bigint,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_questions (
    id bigint NOT NULL AUTO_INCREMENT,
    correct_option varchar(255),
    marks INT,
    optiona varchar(255),
    optionb varchar(255),
    optionc varchar(255),
    optiond varchar(255),
    question_text TEXT,
    test_id bigint,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_resumes (
    id bigint NOT NULL AUTO_INCREMENT,
    parsed_data_json LONGTEXT,
    resume_url varchar(255),
    student_id bigint,
    updated_at datetime(6),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_students (
    id bigint NOT NULL AUTO_INCREMENT,
    branch varchar(255),
    cgpa decimal(38,2),
    created_at datetime(6),
    enrollment_no varchar(255),
    parsed_data_json LONGTEXT,
    passing_year INT,
    resume_url varchar(255),
    updated_at datetime(6),
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT UK_fc0sykicdeaqu7sxwr7mkqws UNIQUE (enrollment_no),
    CONSTRAINT UK_bb1o35t7ga0wevfrkgm8pp3r1 UNIQUE (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_tests (
    id bigint NOT NULL AUTO_INCREMENT,
    duration INT,
    instructions TEXT,
    job_id bigint,
    passing_marks INT,
    scheduled_date datetime(6),
    total_marks INT,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placement_tpo (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    department varchar(255),
    designation varchar(255),
    updated_at datetime(6),
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT UK_lojvjvgkkudeq19maaxfdid8c UNIQUE (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS plagiarism_flags (
    id bigint NOT NULL AUTO_INCREMENT,
    contest_id bigint,
    created_at datetime(6) NOT NULL,
    resolution varchar(500),
    resolved_at datetime(6),
    similarity_score DOUBLE NOT NULL,
    status varchar(32) NOT NULL,
    submission_id_1 bigint NOT NULL,
    submission_id_2 bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problem_bookmarks (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    problem_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_bookmark_user (user_id),
    CONSTRAINT uk_bookmark_user_problem UNIQUE (user_id, problem_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problem_discussion_votes (
    id bigint NOT NULL AUTO_INCREMENT,
    discussion_id bigint NOT NULL,
    user_id bigint NOT NULL,
    vote_delta INT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_disc_vote_user UNIQUE (discussion_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problem_discussions (
    id bigint NOT NULL AUTO_INCREMENT,
    accepted BIT(1) NOT NULL,
    author_name varchar(255) NOT NULL,
    author_role varchar(100) NOT NULL,
    code_snippet TEXT,
    college varchar(255),
    content TEXT NOT NULL,
    created_at datetime(6) NOT NULL,
    language varchar(64) NOT NULL,
    problem_id bigint NOT NULL,
    replies_count INT NOT NULL,
    tags_csv varchar(500),
    title varchar(255) NOT NULL,
    user_id bigint,
    votes INT NOT NULL,
    PRIMARY KEY (id),
    KEY idx_disc_problem_votes (problem_id, votes)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS rapid_submission_violations (
    id bigint NOT NULL AUTO_INCREMENT,
    blocked BIT(1) NOT NULL,
    contest_id bigint NOT NULL,
    timestamp datetime(6) NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS rating_history (
    id bigint NOT NULL AUTO_INCREMENT,
    `change` DOUBLE NOT NULL,
    new_rating DOUBLE NOT NULL,
    old_rating DOUBLE NOT NULL,
    reason varchar(255) NOT NULL,
    timestamp datetime(6) NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    expires_at datetime(6) NOT NULL,
    last_used_at datetime(6),
    revoked_at datetime(6),
    token_hash varchar(64) NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_rt_user_id (user_id),
    KEY idx_rt_token_hash (token_hash),
    KEY idx_rt_expires_at (expires_at),
    CONSTRAINT UK_o2mlirhldriil2y7krapq4frt UNIQUE (token_hash)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS review_flags (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    notes LONGTEXT,
    reason varchar(255),
    reviewer_id bigint,
    status varchar(255),
    submission_id bigint NOT NULL,
    updated_at datetime(6),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS shadow_rankings (
    id bigint NOT NULL AUTO_INCREMENT,
    computed_at datetime(6),
    contest_id bigint NOT NULL,
    metric_value DOUBLE,
    shadow_rank INT,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT UK54k4p3x0grxyacs2aycv2lv9 UNIQUE (contest_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS submission_bonus (
    id bigint NOT NULL AUTO_INCREMENT,
    bonus_amount DOUBLE NOT NULL,
    contest_id bigint,
    reason varchar(255) NOT NULL,
    submission_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS submission_logs (
    id bigint NOT NULL AUTO_INCREMENT,
    problem_id bigint NOT NULL,
    result varchar(255) NOT NULL,
    timestamp datetime(6) NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS submission_snippet_matches (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    match_percentage DOUBLE,
    snippet_id bigint NOT NULL,
    submission_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS suspicious_activities (
    id bigint NOT NULL AUTO_INCREMENT,
    contest_id bigint NOT NULL,
    created_at datetime(6) NOT NULL,
    details TEXT,
    reason varchar(255) NOT NULL,
    resolved BIT(1) NOT NULL,
    score DOUBLE NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_configs (
    config_key varchar(100) NOT NULL,
    config_value TEXT NOT NULL,
    last_modified_by varchar(255),
    updated_at datetime(6),
    PRIMARY KEY (config_key)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tab_switch_logs (
    id bigint NOT NULL AUTO_INCREMENT,
    contest_id bigint NOT NULL,
    timestamp datetime(6) NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_contest_scores (
    id bigint NOT NULL AUTO_INCREMENT,
    bonus_awarded DOUBLE NOT NULL,
    contest_id bigint NOT NULL,
    team_id bigint NOT NULL,
    total_score DOUBLE NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_coordination_flags (
    id bigint NOT NULL AUTO_INCREMENT,
    contest_id bigint,
    created_at datetime(6),
    reason varchar(255),
    user_ids LONGTEXT,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_members (
    team_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (team_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS teams (
    id bigint NOT NULL AUTO_INCREMENT,
    name varchar(255) NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS topic_prerequisites (
    prerequisite_id bigint NOT NULL,
    topic_id bigint NOT NULL,
    PRIMARY KEY (prerequisite_id, topic_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS topics (
    id bigint NOT NULL AUTO_INCREMENT,
    category varchar(255) NOT NULL,
    description varchar(1000),
    difficulty_label varchar(32),
    difficulty_level INT,
    estimated_hours INT,
    name varchar(255) NOT NULL,
    path_tag varchar(128),
    phase varchar(64),
    PRIMARY KEY (id),
    CONSTRAINT UK_7tuhnscjpohbffmp7btit1uff UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS typing_best_scores (
    id bigint NOT NULL AUTO_INCREMENT,
    badges_json TEXT,
    best_accuracy DOUBLE NOT NULL,
    best_achieved_at datetime(6),
    best_duration INT NOT NULL,
    best_errors INT NOT NULL,
    best_raw_wpm INT NOT NULL,
    best_text_id bigint,
    best_wpm INT NOT NULL,
    heatmap_json TEXT,
    last_test_date date,
    level_value INT NOT NULL,
    streak_days INT NOT NULL,
    total_practice_seconds INT NOT NULL,
    total_tests INT NOT NULL,
    user_id bigint NOT NULL,
    xp INT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_typing_best_user UNIQUE (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS typing_test_results (
    id bigint NOT NULL AUTO_INCREMENT,
    accuracy DOUBLE NOT NULL,
    category varchar(80),
    created_at datetime(6) NOT NULL,
    duration_seconds INT,
    errors INT NOT NULL,
    mode varchar(24) NOT NULL,
    text_snippet varchar(400),
    user_id bigint NOT NULL,
    word_count_target INT,
    wpm INT NOT NULL,
    PRIMARY KEY (id),
    KEY idx_typing_results_user (user_id),
    KEY idx_typing_results_mode_created (mode, created_at),
    KEY idx_typing_results_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS typing_texts (
    id bigint NOT NULL AUTO_INCREMENT,
    active BIT(1) NOT NULL,
    category varchar(255) NOT NULL,
    content TEXT NOT NULL,
    difficulty varchar(255) NOT NULL,
    source varchar(255),
    used_count INT NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_badges (
    id bigint NOT NULL AUTO_INCREMENT,
    awarded_at datetime(6),
    badge_id bigint NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT UK5r2v5xn0il3p8dc9nf4v94r2b UNIQUE (user_id, badge_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_daily_stats (
    id bigint NOT NULL AUTO_INCREMENT,
    date date NOT NULL,
    points_earned DOUBLE,
    problems_solved INT,
    submission_count INT NOT NULL,
    submissions INT NOT NULL,
    time_spent INT,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_uds_user_date (user_id, date),
    KEY idx_uds_user_submissions (user_id, submissions)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_ips (
    id bigint NOT NULL AUTO_INCREMENT,
    ip_address varchar(255) NOT NULL,
    last_seen datetime(6) NOT NULL,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT UKf3w41kj6c6m00xxomi37clsjt UNIQUE (user_id, ip_address)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_legacy_scores (
    user_id bigint NOT NULL,
    last_updated datetime(6),
    legacy_score DOUBLE NOT NULL,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_platforms (
    id bigint NOT NULL AUTO_INCREMENT,
    access_token LONGTEXT,
    created_at datetime(6) NOT NULL,
    last_fetched datetime(6),
    platform varchar(32) NOT NULL,
    updated_at datetime(6) NOT NULL,
    user_id bigint NOT NULL,
    username varchar(255) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_user_platforms_user (user_id),
    KEY idx_user_platforms_platform (platform),
    KEY idx_user_platforms_last_fetched (last_fetched),
    CONSTRAINT uk_user_platform UNIQUE (user_id, platform)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_problem_attempts (
    problem_id bigint NOT NULL,
    user_id bigint NOT NULL,
    attempt_count INT NOT NULL,
    time_spent INT NOT NULL,
    PRIMARY KEY (problem_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_profile (
    user_id bigint NOT NULL,
    last_updated datetime(6),
    resume_strength INT,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_skill (
    user_id bigint NOT NULL,
    average_score DOUBLE,
    games_played INT,
    highest_score DOUBLE,
    last_updated datetime(6) NOT NULL,
    lowest_score DOUBLE,
    skill_score DOUBLE NOT NULL,
    version INT,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_solved_problems (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6) NOT NULL,
    difficulty varchar(20),
    platform varchar(32) NOT NULL,
    problem_id varchar(255) NOT NULL,
    problem_name varchar(500) NOT NULL,
    problem_url varchar(1000),
    solved_at datetime(6),
    topic_tags TEXT,
    user_id bigint NOT NULL,
    PRIMARY KEY (id),
    KEY idx_solved_user (user_id),
    KEY idx_solved_platform (platform),
    KEY idx_solved_difficulty (difficulty),
    KEY idx_solved_solved_at (solved_at),
    CONSTRAINT uk_user_platform_problem UNIQUE (user_id, platform, problem_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_streak_state (
    user_id bigint NOT NULL,
    freeze_count INT NOT NULL,
    last_freeze_date date,
    longest_streak INT NOT NULL,
    updated_at datetime(6) NOT NULL,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_topic_mastery (
    topic_id bigint NOT NULL,
    user_id bigint NOT NULL,
    last_practiced datetime(6),
    mastery_score DOUBLE NOT NULL,
    times_practiced INT,
    PRIMARY KEY (topic_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS votes (
    id bigint NOT NULL AUTO_INCREMENT,
    created_at datetime(6),
    target_id bigint,
    target_type varchar(255),
    updated_at datetime(6),
    user_id bigint,
    vote_value INT,
    PRIMARY KEY (id),
    KEY idx_votes_target (target_type, target_id),
    KEY idx_votes_user (user_id),
    CONSTRAINT UK9t1fbxvh0fd4jixg48gnr0xn4 UNIQUE (user_id, target_type, target_id)
) ENGINE=InnoDB;

-- Reconcile columns for pre-existing databases created prior to V8
SET @v8_add_submissions_status := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'status') = 0,
    'ALTER TABLE submissions ADD COLUMN status VARCHAR(255) NOT NULL DEFAULT ''PENDING''',
    'SELECT 1'
);
PREPARE stmt_v8_sub_status FROM @v8_add_submissions_status;
EXECUTE stmt_v8_sub_status;
DEALLOCATE PREPARE stmt_v8_sub_status;

SET @v8_add_submissions_output := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'output') = 0,
    'ALTER TABLE submissions ADD COLUMN output TEXT NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_output FROM @v8_add_submissions_output;
EXECUTE stmt_v8_sub_output;
DEALLOCATE PREPARE stmt_v8_sub_output;

SET @v8_add_submissions_exec_time := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'execution_time') = 0,
    'ALTER TABLE submissions ADD COLUMN execution_time INT NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_exec_time FROM @v8_add_submissions_exec_time;
EXECUTE stmt_v8_sub_exec_time;
DEALLOCATE PREPARE stmt_v8_sub_exec_time;

SET @v8_add_submissions_time_taken := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'time_taken_seconds') = 0,
    'ALTER TABLE submissions ADD COLUMN time_taken_seconds INT NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_time_taken FROM @v8_add_submissions_time_taken;
EXECUTE stmt_v8_sub_time_taken;
DEALLOCATE PREPARE stmt_v8_sub_time_taken;

SET @v8_add_submissions_upset := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'upset_multiplier') = 0,
    'ALTER TABLE submissions ADD COLUMN upset_multiplier DOUBLE NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_upset FROM @v8_add_submissions_upset;
EXECUTE stmt_v8_sub_upset;
DEALLOCATE PREPARE stmt_v8_sub_upset;

SET @v8_add_submissions_submitted_at := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'submitted_at') = 0,
    'ALTER TABLE submissions ADD COLUMN submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)',
    'SELECT 1'
);
PREPARE stmt_v8_sub_submitted_at FROM @v8_add_submissions_submitted_at;
EXECUTE stmt_v8_sub_submitted_at;
DEALLOCATE PREPARE stmt_v8_sub_submitted_at;

SET @v8_add_submissions_readability := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'readability_score') = 0,
    'ALTER TABLE submissions ADD COLUMN readability_score DOUBLE NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_readability FROM @v8_add_submissions_readability;
EXECUTE stmt_v8_sub_readability;
DEALLOCATE PREPARE stmt_v8_sub_readability;

SET @v8_add_submissions_tc := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'time_complexity') = 0,
    'ALTER TABLE submissions ADD COLUMN time_complexity VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_tc FROM @v8_add_submissions_tc;
EXECUTE stmt_v8_sub_tc;
DEALLOCATE PREPARE stmt_v8_sub_tc;

SET @v8_add_submissions_sc := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'submissions' AND column_name = 'space_complexity') = 0,
    'ALTER TABLE submissions ADD COLUMN space_complexity VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_sub_sc FROM @v8_add_submissions_sc;
EXECUTE stmt_v8_sub_sc;
DEALLOCATE PREPARE stmt_v8_sub_sc;

SET @v8_add_job_company_name := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'placement_jobs' AND column_name = 'company_name') = 0,
    'ALTER TABLE placement_jobs ADD COLUMN company_name VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_job_company_name FROM @v8_add_job_company_name;
EXECUTE stmt_v8_job_company_name;
DEALLOCATE PREPARE stmt_v8_job_company_name;

SET @v8_add_pq_optiona := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'placement_questions' AND column_name = 'optiona') = 0,
    'ALTER TABLE placement_questions ADD COLUMN optiona VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_pq_optiona FROM @v8_add_pq_optiona;
EXECUTE stmt_v8_pq_optiona;
DEALLOCATE PREPARE stmt_v8_pq_optiona;

SET @v8_add_pq_optionb := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'placement_questions' AND column_name = 'optionb') = 0,
    'ALTER TABLE placement_questions ADD COLUMN optionb VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_pq_optionb FROM @v8_add_pq_optionb;
EXECUTE stmt_v8_pq_optionb;
DEALLOCATE PREPARE stmt_v8_pq_optionb;

SET @v8_add_pq_optionc := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'placement_questions' AND column_name = 'optionc') = 0,
    'ALTER TABLE placement_questions ADD COLUMN optionc VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_pq_optionc FROM @v8_add_pq_optionc;
EXECUTE stmt_v8_pq_optionc;
DEALLOCATE PREPARE stmt_v8_pq_optionc;

SET @v8_add_pq_optiond := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'placement_questions' AND column_name = 'optiond') = 0,
    'ALTER TABLE placement_questions ADD COLUMN optiond VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_pq_optiond FROM @v8_add_pq_optiond;
EXECUTE stmt_v8_pq_optiond;
DEALLOCATE PREPARE stmt_v8_pq_optiond;

SET @v8_add_users_ai_last_used := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'ai_last_used_at') = 0,
    'ALTER TABLE users ADD COLUMN ai_last_used_at DATETIME(6) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_users_ai FROM @v8_add_users_ai_last_used;
EXECUTE stmt_v8_users_ai;
DEALLOCATE PREPARE stmt_v8_users_ai;

SET @v8_add_quizzes_created_at := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'quizzes' AND column_name = 'created_at') = 0,
    'ALTER TABLE quizzes ADD COLUMN created_at DATETIME(6) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_quizzes_created FROM @v8_add_quizzes_created_at;
EXECUTE stmt_v8_quizzes_created;
DEALLOCATE PREPARE stmt_v8_quizzes_created;

SET @v8_add_quizzes_updated_at := IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'quizzes' AND column_name = 'updated_at') = 0,
    'ALTER TABLE quizzes ADD COLUMN updated_at DATETIME(6) NULL',
    'SELECT 1'
);
PREPARE stmt_v8_quizzes_updated FROM @v8_add_quizzes_updated_at;
EXECUTE stmt_v8_quizzes_updated;
DEALLOCATE PREPARE stmt_v8_quizzes_updated;

-- Ensure V3 problem-set scaling indexes exist on fresh or upgraded databases
SET @v8_idx_contests_title := IF(
    (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'contests' AND index_name = 'idx_contests_title_lookup') = 0,
    'CREATE INDEX idx_contests_title_lookup ON contests (title)',
    'SELECT 1'
);
PREPARE stmt_v8_idx_contests FROM @v8_idx_contests_title;
EXECUTE stmt_v8_idx_contests;
DEALLOCATE PREPARE stmt_v8_idx_contests;

SET @v8_idx_problems_diff := IF(
    (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'problems' AND index_name = 'idx_problems_contest_difficulty_id') = 0,
    'CREATE INDEX idx_problems_contest_difficulty_id ON problems (contest_id, difficulty, id)',
    'SELECT 1'
);
PREPARE stmt_v8_idx_prob_diff FROM @v8_idx_problems_diff;
EXECUTE stmt_v8_idx_prob_diff;
DEALLOCATE PREPARE stmt_v8_idx_prob_diff;

SET @v8_idx_problems_title := IF(
    (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'problems' AND index_name = 'idx_problems_contest_title_lookup') = 0,
    'CREATE INDEX idx_problems_contest_title_lookup ON problems (contest_id, title)',
    'SELECT 1'
);
PREPARE stmt_v8_idx_prob_title FROM @v8_idx_problems_title;
EXECUTE stmt_v8_idx_prob_title;
DEALLOCATE PREPARE stmt_v8_idx_prob_title;

-- Ensure coding problem-set mode normalization also applies when contests is created in V8
UPDATE contests
SET mode = 'PROBLEM_SET'
WHERE UPPER(TRIM(title)) = 'CODING CORE PROBLEM SET (100)'
  AND (mode IS NULL OR UPPER(TRIM(mode)) <> 'PROBLEM_SET');

