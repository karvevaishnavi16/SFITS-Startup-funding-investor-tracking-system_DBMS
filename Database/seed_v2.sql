-- ============================================================
-- SFITS v2 - Seed Data
-- All records are fictional and intended for development.
-- Run once, after creating all 16 tables and audit triggers.
-- Check that IDs 1001-1007 and startup names are not already used.
-- ============================================================

USE sfits_v2;

START TRANSACTION;

-- 1. USERS
-- Passwords are bcrypt hashed for authentication.
-- Existing user accounts are preserved.

INSERT INTO USERS (username, email, password, role)
SELECT 'Aarav Mehta', 'founder@test.com',
'$2b$12$vUvk7snMDNmvUGbPbdrnQuXtogOD6QW/pk2ojtdUIlgBvRWjZ1rBS',
'founder'
WHERE NOT EXISTS (
    SELECT 1 FROM USERS WHERE email = 'founder@test.com'
);

INSERT INTO USERS (username, email, password, role)
SELECT 'Rohan Desai', 'investor@test.com',
'$2b$12$hEM1YpFCD1vGq7x2gKKMJujTPmaAlLbQkLS.AGziOu7w20FyE5B8m',
'investor'
WHERE NOT EXISTS (
    SELECT 1 FROM USERS WHERE email = 'investor@test.com'
);

INSERT INTO USERS (username, email, password, role)
SELECT 'Ananya Shah', 'investor2@sfits-demo.example',
'$2b$12$Nexi3dMvxq1Ky1T3HYY.L.EyI1St6vsi8ExkwUOLL6lA5E4rOYO/K',
'investor'
WHERE NOT EXISTS (
    SELECT 1 FROM USERS WHERE email = 'investor2@sfits-demo.example'
);

-- Retrieve existing user IDs

SET @uid_f = (
    SELECT user_id FROM USERS
    WHERE email = 'founder@test.com' AND role = 'founder'
);

SET @uid_i1 = (
    SELECT user_id FROM USERS
    WHERE email = 'investor@test.com' AND role = 'investor'
);

SET @uid_i2 = (
    SELECT user_id FROM USERS
    WHERE email = 'investor2@sfits-demo.example'
    AND role = 'investor'
);


-- 2. INDUSTRIES

INSERT IGNORE INTO INDUSTRY (industry_name)
VALUES
('FinTech'),
('HealthTech'),
('EdTech');

SET @fintech = (
    SELECT industry_id FROM INDUSTRY
    WHERE industry_name = 'FinTech'
);

SET @healthtech = (
    SELECT industry_id FROM INDUSTRY
    WHERE industry_name = 'HealthTech'
);

SET @edtech = (
    SELECT industry_id FROM INDUSTRY
    WHERE industry_name = 'EdTech'
);


-- 3. STARTUPS

INSERT INTO STARTUP (
    startup_id, startup_name, founded_year,
    stage, city, state, country, industry_id, user_id
)
VALUES
(1001, 'QuickPay', 2023, 'Series A',
 'Mumbai', 'Maharashtra', 'India', @fintech, @uid_f),

(1002, 'MedAssist', 2024, 'Seed',
 'Pune', 'Maharashtra', 'India', @healthtech, @uid_f),

(1003, 'SkillSphere', 2025, 'Pre-Seed',
 'Bengaluru', 'Karnataka', 'India', @edtech, @uid_f);


-- 4. STARTUP SNAPSHOTS

INSERT INTO STARTUP_SNAPSHOT (
    startup_id, business_model, problem_solving,
    target_market, product_summary, revenue_model,
    current_traction, future_plan, monthly_revenue,
    customer_count, user_count, growth_percentage, burn_rate
)
VALUES
(1001, 'B2B SaaS', 'Complex payments',
 'Small businesses', 'Digital payment platform',
 'Subscription', '100 customers', 'Expand across India',
 150000, 100, 250, 12.50, 80000),

(1002, 'B2B SaaS', 'Fragmented clinic records',
 'Clinics', 'Healthcare management platform',
 'Subscription', '25 clinics', 'Expand clinic network',
 250000, 25, 1200, 18.50, 120000),

(1003, 'B2C', 'Lack of practical training',
 'College students', 'Skill development platform',
 'Freemium', '2000 learners', 'Add practical bootcamps',
 90000, 300, 2000, 22.50, 60000);


-- 5. FOUNDERS
-- Initial ownership totals 100% for each startup.

INSERT INTO FOUNDER (
    founder_id, founder_name, founder_email,
    founder_role, initial_equity, startup_id, user_id
)
VALUES
(1001, 'Aarav Mehta', 'founder@test.com',
 'CEO', 60.00, 1001, @uid_f),

(1002, 'Isha Patil', 'cto@quickpay.example',
 'CTO', 40.00, 1001, NULL),

(1003, 'Aarav Mehta', 'founder@test.com',
 'CEO', 70.00, 1002, @uid_f),

(1004, 'Neha Kulkarni', 'coo@medassist.example',
 'COO', 30.00, 1002, NULL),

(1005, 'Aarav Mehta', 'founder@test.com',
 'CEO', 100.00, 1003, @uid_f);


-- 6. INVESTORS

INSERT INTO INVESTOR (
    investor_name, firm_name, investor_type,
    country, user_id, is_visible
)
SELECT 'Rohan Desai', 'Horizon Ventures',
       'VC', 'India', @uid_i1, 1
WHERE NOT EXISTS (
    SELECT 1 FROM INVESTOR WHERE user_id = @uid_i1
);

INSERT INTO INVESTOR (
    investor_name, firm_name, investor_type,
    country, user_id, is_visible
)
SELECT 'Ananya Shah', 'Seed Partners',
       'Angel', 'India', @uid_i2, 1
WHERE NOT EXISTS (
    SELECT 1 FROM INVESTOR WHERE user_id = @uid_i2
);

SET @i1 = (
    SELECT investor_id FROM INVESTOR
    WHERE user_id = @uid_i1
);

SET @i2 = (
    SELECT investor_id FROM INVESTOR
    WHERE user_id = @uid_i2
);


-- 7. INVESTOR FOCUS INDUSTRIES

INSERT IGNORE INTO INVESTOR_FOCUS_INDUSTRY (
    investor_id, industry_id
)
VALUES
(@i1, @fintech),
(@i1, @edtech),
(@i2, @healthtech),
(@i2, @edtech);


-- 8. FUNDING ROUNDS
-- Valuation represents pre-money valuation.
-- Only confirmed investments contribute to amount raised.

INSERT INTO FUNDING_ROUND (
    round_id, round_type, round_date, valuation,
    total_amount_raised, target_amount, amount_raised,
    status, startup_id
)
VALUES
(1001, 'Initial', '2023-01-01',
 0, 0, 0, 0, 'Closed', 1001),

(1002, 'Initial', '2024-01-01',
 0, 0, 0, 0, 'Closed', 1002),

(1003, 'Initial', '2025-01-01',
 0, 0, 0, 0, 'Closed', 1003),

(1004, 'Seed', '2026-02-01',
 4000000, 1000000, 1000000, 1000000, 'Closed', 1001),

(1005, 'Seed', '2026-03-01',
 4500000, 500000, 500000, 500000, 'Closed', 1002),

(1006, 'Series A', CURDATE(),
 12000000, 0, 3000000, 0, 'Open', 1001),

(1007, 'Pre-Seed', CURDATE(),
 3000000, 0, 750000, 0, 'Open', 1003);


-- 9. INVITATIONS

INSERT INTO INVITATION (
    invitation_id, round_id, investor_id,
    status, invited_at, responded_at
)
VALUES
(1001, 1004, @i1, 'Accepted',
 '2026-01-20 10:00:00', '2026-01-21 10:00:00'),

(1002, 1005, @i2, 'Accepted',
 '2026-02-20 10:00:00', '2026-02-21 10:00:00'),

(1003, 1006, @i1, 'Accepted', NOW(), NOW()),

(1004, 1006, @i2, 'Pending', NOW(), NULL),

(1005, 1007, @i1, 'Accepted', NOW(), NOW()),

(1006, 1007, @i2, 'Declined', NOW(), NOW());


-- 10. COMMITMENTS

INSERT INTO COMMITMENT (
    invitation_id, amount, status, created_at, decided_at
)
VALUES
(1001, 1000000, 'Confirmed',
 '2026-01-22 10:00:00', '2026-02-01 12:00:00'),

(1002, 500000, 'Confirmed',
 '2026-02-22 10:00:00', '2026-03-01 12:00:00'),

(1003, 750000, 'Pending', NOW(), NULL),

(1005, 150000, 'Rejected', NOW(), NOW());


-- 11. INVESTMENTS
-- Only confirmed commitments become investments.

INSERT INTO INVESTMENT (
    investor_id, round_id, amount_invested,
    equity_acquired, deal_reference
)
VALUES
(@i1, 1004, 1000000, 20.00, 'QP-SEED-001'),

(@i2, 1005, 500000, 10.00, 'MA-SEED-001');


-- 12. EQUITY HISTORY
-- Initial ownership and ownership after funding.

INSERT INTO EQUITY_HISTORY (
    startup_id, round_id, founder_id, investor_id,
    equity_percentage, recorded_at
)
VALUES

-- QuickPay initial ownership
(1001, 1001, 1001, NULL, 60.00, '2023-01-01 12:00:00'),
(1001, 1001, 1002, NULL, 40.00, '2023-01-01 12:00:00'),

-- MedAssist initial ownership
(1002, 1002, 1003, NULL, 70.00, '2024-01-01 12:00:00'),
(1002, 1002, 1004, NULL, 30.00, '2024-01-01 12:00:00'),

-- SkillSphere initial ownership
(1003, 1003, 1005, NULL, 100.00, '2025-01-01 12:00:00'),

-- QuickPay ownership after Seed round
(1001, 1004, 1001, NULL, 48.00, '2026-02-01 12:00:00'),
(1001, 1004, 1002, NULL, 32.00, '2026-02-01 12:00:00'),
(1001, 1004, NULL, @i1, 20.00, '2026-02-01 12:00:00'),

-- MedAssist ownership after Seed round
(1002, 1005, 1003, NULL, 63.00, '2026-03-01 12:00:00'),
(1002, 1005, 1004, NULL, 27.00, '2026-03-01 12:00:00'),
(1002, 1005, NULL, @i2, 10.00, '2026-03-01 12:00:00');


-- 13. EQUITY HISTORY AUDIT
-- Automatically populated by the after_equity_insert trigger.
-- No manual INSERT required.


-- 14. INVESTOR PIPELINE

INSERT INTO INVESTOR_PIPELINE (
    pipeline_id, startup_id, investor_name,
    investor_email, firm_name, expected_amount,
    stage, notes
)
VALUES
(1001, 1001, 'Rohan Desai', 'investor@test.com',
 'Horizon Ventures', 750000, 'Interested', 'Reviewing terms'),

(1002, 1001, 'Ananya Shah', 'investor2@sfits-demo.example',
 'Seed Partners', 500000, 'Contacted', 'Pitch deck shared'),

(1003, 1002, 'Kabir Joshi', 'kabir@healthcare.example',
 'Healthcare Fund', 1000000, 'Meeting', 'Discuss expansion'),

(1004, 1003, 'Mira Rao', 'mira@learning.example',
 'Learning Angels', 250000, 'Identified', 'Potential investor'),

(1005, 1002, 'Ananya Shah', 'investor2@sfits-demo.example',
 'Seed Partners', 500000, 'Committed', 'Seed round confirmed');


-- 15. FOLLOW-UPS

INSERT INTO FOLLOW_UP (
    pipeline_id, title, activity_type, due_date, notes, status
)
VALUES
(1001, 'Discuss Series A terms', 'Meeting',
 DATE_ADD(NOW(), INTERVAL 2 DAY),
 'Prepare financial summary', 'Pending'),

(1001, 'Send revised pitch', 'Email',
 DATE_SUB(NOW(), INTERVAL 1 DAY),
 'Follow up', 'Pending'),

(1002, 'Introduction call', 'Call',
 DATE_ADD(NOW(), INTERVAL 4 DAY),
 'Introduce founders', 'Pending'),

(1003, 'Expansion meeting', 'Meeting',
 DATE_ADD(NOW(), INTERVAL 5 DAY),
 'Share growth metrics', 'Pending'),

(1004, 'Send introduction', 'Email',
 DATE_ADD(NOW(), INTERVAL 7 DAY),
 'Share overview', 'Pending'),

(1005, 'Seed round review', 'Meeting',
 DATE_SUB(NOW(), INTERVAL 3 DAY),
 'Review commitment', 'Completed');


-- 16. NOTIFICATIONS

INSERT INTO NOTIFICATION (
    user_id, title, message, is_read
)
VALUES
(@uid_i1, 'Investment confirmed',
 'QuickPay Seed commitment was confirmed.', TRUE),

(@uid_i2, 'Investment confirmed',
 'MedAssist Seed commitment was confirmed.', TRUE),

(@uid_i1, 'Commitment submitted',
 'Your QuickPay commitment is pending.', FALSE),

(@uid_i1, 'Commitment rejected',
 'Your SkillSphere commitment was rejected.', FALSE),

(@uid_i2, 'New invitation',
 'QuickPay invited you to its Series A round.', FALSE),

(@uid_f, 'New commitment',
 'QuickPay has a pending commitment of INR 750,000.', FALSE),

(@uid_f, 'Invitation declined',
 'A SkillSphere investor declined the invitation.', FALSE),

(@uid_f, 'Follow-up due',
 'A QuickPay pitch follow-up needs attention.', FALSE);


-- ============================================================
-- VERIFY INSERTED DATA
-- ============================================================

SELECT * FROM STARTUP
WHERE startup_id IN (1001, 1002, 1003);

-- Every ownership snapshot should total 100%

SELECT startup_id, round_id,
       SUM(equity_percentage) AS total_equity
FROM EQUITY_HISTORY
WHERE startup_id IN (1001, 1002, 1003)
GROUP BY startup_id, round_id;

-- Expected audit records: 11

SELECT COUNT(*) AS audit_rows
FROM EQUITY_HISTORY_AUDIT
WHERE startup_id IN (1001, 1002, 1003);

-- Execute COMMIT separately if all queries succeeded.
-- Execute ROLLBACK instead if any query failed.