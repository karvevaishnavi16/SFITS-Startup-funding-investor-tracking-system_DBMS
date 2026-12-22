const db = require("../config/db");


// ================= CURRENT CAP TABLE =================

async function getCapTable(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT e.ownership_id,
                    e.founder_id,
                    e.investor_id,
                    COALESCE(f.founder_name, i.investor_name)
                        AS stakeholder_name,
                    CASE
                        WHEN e.founder_id IS NOT NULL
                        THEN 'Founder'
                        ELSE 'Investor'
                    END AS stakeholder_type,
                    e.equity_percentage,
                    e.round_id,
                    e.recorded_at

             FROM EQUITY_HISTORY e

             LEFT JOIN FOUNDER f
             ON e.founder_id = f.founder_id

             LEFT JOIN INVESTOR i
             ON e.investor_id = i.investor_id

             WHERE e.startup_id = ?
             AND e.round_id = (
                 SELECT MAX(round_id)
                 FROM EQUITY_HISTORY
                 WHERE startup_id = ?
             )

             ORDER BY e.equity_percentage DESC`,

            [req.startupId, req.startupId]
        );

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        next(error);
    }
}


// ================= EQUITY HISTORY =================

async function getEquityHistory(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT e.ownership_id,
                    e.round_id,
                    fr.round_type,
                    fr.round_date,
                    e.founder_id,
                    e.investor_id,
                    COALESCE(f.founder_name, i.investor_name)
                        AS stakeholder_name,
                    e.equity_percentage,
                    e.recorded_at

             FROM EQUITY_HISTORY e

             JOIN FUNDING_ROUND fr
             ON e.round_id = fr.round_id

             LEFT JOIN FOUNDER f
             ON e.founder_id = f.founder_id

             LEFT JOIN INVESTOR i
             ON e.investor_id = i.investor_id

             WHERE e.startup_id = ?

             ORDER BY e.round_id,
                      e.equity_percentage DESC`,

            [req.startupId]
        );

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        next(error);
    }
}


// ================= INVESTOR INVESTMENTS =================

async function getMyInvestments(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT inv.investment_id,
                    s.startup_name,
                    fr.round_id,
                    fr.round_type,
                    fr.round_date,
                    inv.amount_invested,
                    inv.equity_acquired,
                    inv.deal_reference

             FROM INVESTMENT inv

             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id

             JOIN FUNDING_ROUND fr
             ON inv.round_id = fr.round_id

             JOIN STARTUP s
             ON fr.startup_id = s.startup_id

             WHERE i.user_id = ?

             ORDER BY fr.round_date DESC,
                      inv.investment_id DESC`,

            [req.user.user_id]
        );

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        next(error);
    }
}


module.exports = {
    getCapTable,
    getEquityHistory,
    getMyInvestments
};