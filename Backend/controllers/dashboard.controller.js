
const db = require("../config/db");

// ================= FOUNDER DASHBOARD =================

async function getFounderDashboard(req, res, next) {
    try {
        const userId = req.user.user_id;

        // Funding summary across the founder's startups
        const [fundingSummary] = await db.execute(
            `SELECT
                COUNT(DISTINCT fr.round_id) AS total_rounds,
                SUM(CASE WHEN fr.status = 'Open' THEN 1 ELSE 0 END) AS active_rounds,
                COALESCE(SUM(fr.target_amount), 0) AS total_target,
                COALESCE(SUM(fr.amount_raised), 0) AS total_raised
             FROM STARTUP s
             LEFT JOIN FUNDING_ROUND fr ON fr.startup_id = s.startup_id
             WHERE s.user_id = ?`,
            [userId]
        );

        // Pending commitments and confirmed investments
        const [commitmentSummary] = await db.execute(
            `SELECT
                COUNT(DISTINCT CASE
                    WHEN c.status = 'Pending' THEN c.commitment_id
                END) AS pending_commitments,
                COUNT(DISTINCT CASE
                    WHEN c.status = 'Confirmed' THEN c.commitment_id
                END) AS confirmed_commitments,
                COUNT(DISTINCT CASE
                    WHEN c.status = 'Confirmed' THEN i.investor_id
                END) AS investors
             FROM STARTUP s
             JOIN FUNDING_ROUND fr ON fr.startup_id = s.startup_id
             JOIN INVITATION inv ON inv.round_id = fr.round_id
             LEFT JOIN COMMITMENT c ON c.invitation_id = inv.invitation_id
             LEFT JOIN INVESTMENT i ON i.round_id = fr.round_id
                 AND i.investor_id = inv.investor_id
             WHERE s.user_id = ?`,
            [userId]
        );

        // Funding progress by round
        const [fundingProgress] = await db.execute(
            `SELECT
                fr.round_id,
                s.startup_name,
                fr.round_type,
                fr.target_amount,
                fr.amount_raised,
                fr.status
             FROM FUNDING_ROUND fr
             JOIN STARTUP s ON s.startup_id = fr.startup_id
             WHERE s.user_id = ?
             ORDER BY fr.round_date DESC`,
            [userId]
        );

        // Upcoming founder follow-ups
        const [upcomingFollowUps] = await db.execute(
            `SELECT
                f.follow_up_id,
                f.title,
                f.activity_type,
                f.due_date,
                f.status,
                p.investor_name,
                s.startup_name
             FROM FOLLOW_UP f
             JOIN INVESTOR_PIPELINE p ON p.pipeline_id = f.pipeline_id
             JOIN STARTUP s ON s.startup_id = p.startup_id
             WHERE s.user_id = ?
               AND f.status = 'Pending'
               AND f.due_date >= NOW()
             ORDER BY f.due_date ASC
             LIMIT 10`,
            [userId]
        );

        // Recent notifications
        const [recentNotifications] = await db.execute(
            `SELECT notification_id, title, message, is_read, created_at
             FROM NOTIFICATION
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 10`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            data: {
                funding: fundingSummary[0],
                commitments: commitmentSummary[0],
                funding_progress: fundingProgress,
                upcoming_follow_ups: upcomingFollowUps,
                recent_notifications: recentNotifications
            }
        });

    } catch (error) {
        next(error);
    }
}


// ================= INVESTOR DASHBOARD =================

async function getInvestorDashboard(req, res, next) {
    try {
        const userId = req.user.user_id;

        // Find the investor profile belonging to this user
        const [investors] = await db.execute(
            `SELECT investor_id
             FROM INVESTOR
             WHERE user_id = ?`,
            [userId]
        );

        if (investors.length === 0) {
            return res.status(200).json({
                success: true,
                data: {
                    summary: {
                        total_invested: 0,
                        startups_invested: 0,
                        pending_commitments: 0,
                        confirmed_commitments: 0
                    },
                    investments: [],
                    recent_notifications: []
                }
            });
        }

        const investorId = investors[0].investor_id;

        // Investment and commitment summary
        const [summary] = await db.execute(
            `SELECT
                COALESCE((
                    SELECT SUM(amount_invested)
                    FROM INVESTMENT
                    WHERE investor_id = ?
                ), 0) AS total_invested,

                (
                    SELECT COUNT(DISTINCT fr.startup_id)
                    FROM INVESTMENT i
                    JOIN FUNDING_ROUND fr ON fr.round_id = i.round_id
                    WHERE i.investor_id = ?
                ) AS startups_invested,

                (
                    SELECT COUNT(*)
                    FROM COMMITMENT c
                    JOIN INVITATION inv
                        ON inv.invitation_id = c.invitation_id
                    WHERE inv.investor_id = ?
                      AND c.status = 'Pending'
                ) AS pending_commitments,

                (
                    SELECT COUNT(*)
                    FROM COMMITMENT c
                    JOIN INVITATION inv
                        ON inv.invitation_id = c.invitation_id
                    WHERE inv.investor_id = ?
                      AND c.status = 'Confirmed'
                ) AS confirmed_commitments`,
            [investorId, investorId, investorId, investorId]
        );

        // Investor's investment history
        const [investments] = await db.execute(
            `SELECT
                i.investment_id,
                i.amount_invested,
                i.equity_acquired,
                i.deal_reference,
                fr.round_type,
                fr.round_date,
                s.startup_id,
                s.startup_name
             FROM INVESTMENT i
             JOIN FUNDING_ROUND fr ON fr.round_id = i.round_id
             JOIN STARTUP s ON s.startup_id = fr.startup_id
             WHERE i.investor_id = ?
             ORDER BY fr.round_date DESC`,
            [investorId]
        );

        const [recentNotifications] = await db.execute(
            `SELECT notification_id, title, message, is_read, created_at
             FROM NOTIFICATION
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 10`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            data: {
                summary: summary[0],
                investments,
                recent_notifications: recentNotifications
            }
        });

    } catch (error) {
        next(error);
    }
}

module.exports = {
    getFounderDashboard,
    getInvestorDashboard
};
