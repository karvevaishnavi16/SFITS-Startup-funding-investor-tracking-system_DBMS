USE sfits_v2;

CREATE TABLE IF NOT EXISTS INVITATION (
    invitation_id INT AUTO_INCREMENT PRIMARY KEY,
    round_id INT NOT NULL,
    investor_id INT NOT NULL,

    status ENUM(
        'Pending',
        'Accepted',
        'Declined'
    ) NOT NULL DEFAULT 'Pending',

    invited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    responded_at DATETIME DEFAULT NULL,

    FOREIGN KEY (round_id)
        REFERENCES FUNDING_ROUND(round_id),

    FOREIGN KEY (investor_id)
        REFERENCES INVESTOR(investor_id),

    UNIQUE (round_id, investor_id)
);


CREATE TABLE IF NOT EXISTS COMMITMENT (
    commitment_id INT AUTO_INCREMENT PRIMARY KEY,
    invitation_id INT NOT NULL UNIQUE,

    amount BIGINT UNSIGNED NOT NULL,

    status ENUM(
        'Pending',
        'Confirmed',
        'Rejected',
        'Withdrawn'
    ) NOT NULL DEFAULT 'Pending',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    decided_at DATETIME DEFAULT NULL,

    FOREIGN KEY (invitation_id)
        REFERENCES INVITATION(invitation_id),

    CHECK (amount > 0)
);

-- Purpose: Helps founders track potential investors and fundraising conversations.
CREATE TABLE IF NOT EXISTS INVESTOR_PIPELINE (
    pipeline_id INT AUTO_INCREMENT PRIMARY KEY,
    startup_id INT NOT NULL,
    investor_name VARCHAR(100) NOT NULL,
    investor_email VARCHAR(100),
    firm_name VARCHAR(100),
    expected_amount BIGINT UNSIGNED DEFAULT 0,

    stage ENUM(
        'Identified',
        'Contacted',
        'Meeting',
        'Interested',
        'Committed',
        'Passed'
    ) NOT NULL DEFAULT 'Identified',

    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (startup_id)
        REFERENCES STARTUP(startup_id)
);

-- Purpose: Helps founders manage meetings, calls and follow-up reminders.
CREATE TABLE IF NOT EXISTS FOLLOW_UP (
    follow_up_id INT AUTO_INCREMENT PRIMARY KEY,
    pipeline_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,

    activity_type ENUM(
        'Call',
        'Email',
        'Meeting',
        'Other'
    ) NOT NULL,

    due_date DATETIME NOT NULL,
    notes TEXT,

    status ENUM(
        'Pending',
        'Completed',
        'Cancelled'
    ) NOT NULL DEFAULT 'Pending',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (pipeline_id)
        REFERENCES INVESTOR_PIPELINE(pipeline_id)
        ON DELETE CASCADE
);

-- Purpose: Notifies founders and investors about invitations, commitments and decisions.
CREATE TABLE IF NOT EXISTS NOTIFICATION (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES USERS(user_id)
        ON DELETE CASCADE
);