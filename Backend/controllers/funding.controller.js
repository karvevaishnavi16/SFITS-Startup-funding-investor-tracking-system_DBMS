const db = require("../config/db");


// ================= GET FUNDING ROUNDS =================

async function getRounds(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT * FROM FUNDING_ROUND
             WHERE startup_id = ?
             ORDER BY round_date DESC, round_id DESC`,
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


// ================= CREATE FUNDING ROUND =================

async function createRound(req, res, next) {

    let connection;

    try {

        const { round_type, valuation, target_amount } = req.body;

        connection = await db.getConnection();
        await connection.beginTransaction();


        // Lock startup to prevent simultaneous round creation
        const [startup] = await connection.execute(
            `SELECT startup_id FROM STARTUP
             WHERE startup_id = ? AND user_id = ?
             FOR UPDATE`,
            [req.startupId, req.user.user_id]
        );

        if (startup.length === 0) {

            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }


        // Check whether initial founder equity is established
        const [founders] = await connection.execute(
            `SELECT SUM(initial_equity) AS total_equity
             FROM FOUNDER
             WHERE startup_id = ?`,
            [req.startupId]
        );

        if (Number(founders[0].total_equity) !== 100) {

            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Initialize founder ownership first"
            });
        }


        // Check whether an open round already exists
        const [existing] = await connection.execute(
            `SELECT round_id FROM FUNDING_ROUND
             WHERE startup_id = ? AND status = 'Open'`,
            [req.startupId]
        );

        if (existing.length > 0) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "An open funding round already exists"
            });
        }


        // Create funding round
        const [result] = await connection.execute(
            `INSERT INTO FUNDING_ROUND
             (round_type, round_date, valuation,
              total_amount_raised, target_amount,
              amount_raised, status, startup_id)

             VALUES (?, CURDATE(), ?, 0, ?, 0, 'Open', ?)`,
            [
                round_type,
                valuation,
                target_amount,
                req.startupId
            ]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Funding round created successfully",
            data: {
                round_id: result.insertId
            }
        });

    } catch (error) {

        if (connection) await connection.rollback();

        next(error);

    } finally {

        if (connection) connection.release();
    }
}


// ================= CLOSE FUNDING ROUND =================

async function closeRound(req, res, next) {

    let connection;

    try {

        const roundId = Number(req.params.round_id);

        if (!Number.isSafeInteger(roundId) || roundId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid round ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();


        // Lock startup
        const [startup] = await connection.execute(
            `SELECT startup_id FROM STARTUP
             WHERE startup_id = ? AND user_id = ?
             FOR UPDATE`,
            [req.startupId, req.user.user_id]
        );

        if (startup.length === 0) {

            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }


        // Find and lock the funding round
        const [rounds] = await connection.execute(
            `SELECT status, round_type
             FROM FUNDING_ROUND
             WHERE round_id = ? AND startup_id = ?
             FOR UPDATE`,
            [roundId, req.startupId]
        );

        if (rounds.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Funding round not found"
            });
        }

        if (rounds[0].status !== "Open" ||
            rounds[0].round_type === "Initial") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Only open funding rounds can be closed"
            });
        }


        // Check for pending commitments
        const [pending] = await connection.execute(
            `SELECT COUNT(*) AS total
             FROM COMMITMENT c
             JOIN INVITATION i
             ON c.invitation_id = i.invitation_id
             WHERE i.round_id = ?
             AND c.status = 'Pending'`,
            [roundId]
        );

        if (Number(pending[0].total) > 0) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Resolve pending commitments before closing"
            });
        }


        // Close the funding round
        await connection.execute(
            `UPDATE FUNDING_ROUND
             SET status = 'Closed'
             WHERE round_id = ? AND startup_id = ?`,
            [roundId, req.startupId]
        );

        await connection.commit();

        res.json({
            success: true,
            message: "Funding round closed successfully"
        });

    } catch (error) {

        if (connection) await connection.rollback();

        next(error);

    } finally {

        if (connection) connection.release();
    }
}


module.exports = {
    getRounds,
    createRound,
    closeRound
};