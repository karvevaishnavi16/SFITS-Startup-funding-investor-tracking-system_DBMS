const { processInvestment } = require("../services/equity.service");

const db = require("../config/db");

// ================= SUBMIT COMMITMENT =================

async function submitCommitment(req, res, next) {

    let connection;

    try {

        const invitationId = Number(req.params.invitation_id);
        const { amount } = req.body;

        // Validate invitation ID
        if (!Number.isSafeInteger(invitationId) || invitationId <= 0) {

            return res.status(400).json({
                success: false,
                message: "Invalid invitation ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Check whether invitation belongs to logged-in investor
        const [invitations] = await connection.execute(
            `SELECT inv.round_id
             FROM INVITATION inv
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             WHERE inv.invitation_id = ?
             AND i.user_id = ?`,
            [invitationId, req.user.user_id]
        );

        if (invitations.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Invitation not found"
            });
        }

        // Lock funding round to prevent simultaneous changes
        const [rounds] = await connection.execute(
            `SELECT round_id, status, startup_id
             FROM FUNDING_ROUND
             WHERE round_id = ?
             FOR UPDATE`,
            [invitations[0].round_id]
        );

        if (rounds.length === 0 || rounds[0].status !== "Open") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Funding round is not open"
            });
        }

        // Only accepted invitations can receive commitments
        const [accepted] = await connection.execute(
            `SELECT invitation_id
             FROM INVITATION
             WHERE invitation_id = ?
             AND status = 'Accepted'
             FOR UPDATE`,
            [invitationId]
        );

        if (accepted.length === 0) {

            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Accept the invitation first"
            });
        }

        // Insert investment commitment
        const [result] = await connection.execute(
            `INSERT INTO COMMITMENT
             (invitation_id, amount, status)
             VALUES (?, ?, 'Pending')`,
            [invitationId, amount]
        );

        // Retrieve startup owner's account
        const [startups] = await connection.execute(
            `SELECT user_id, startup_name
             FROM STARTUP
             WHERE startup_id = ?`,
            [rounds[0].startup_id]
        );

        // Notify the founder
        if (startups[0]?.user_id) {

            await connection.execute(
                `INSERT INTO NOTIFICATION
                 (user_id, title, message)
                 VALUES (?, ?, ?)`,
                [
                    startups[0].user_id,
                    "New investment commitment",
                    `An investor submitted a commitment of INR ${amount} for ${startups[0].startup_name}`
                ]
            );
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Commitment submitted successfully",
            data: {
                commitment_id: result.insertId,
                amount,
                status: "Pending"
            }
        });

    } catch (error) {

        if (connection) await connection.rollback();

        // Unique constraint prevents duplicate commitments
        if (error.code === "ER_DUP_ENTRY") {

            return res.status(409).json({
                success: false,
                message: "Commitment already exists"
            });
        }

        next(error);

    } finally {

        if (connection) connection.release();
    }
}

// ================= VIEW MY COMMITMENTS =================

async function getMyCommitments(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT c.*, fr.round_id, fr.round_type,
                    fr.status AS round_status, s.startup_name
             FROM COMMITMENT c
             JOIN INVITATION inv
             ON c.invitation_id = inv.invitation_id
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             JOIN FUNDING_ROUND fr
             ON inv.round_id = fr.round_id
             JOIN STARTUP s
             ON fr.startup_id = s.startup_id
             WHERE i.user_id = ?
             ORDER BY c.created_at DESC`,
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

//withdrawn commitment
// ================= WITHDRAW COMMITMENT =================

async function withdrawCommitment(req, res, next) {

    let connection;

    try {

        const commitmentId = Number(req.params.commitment_id);

        if (!Number.isSafeInteger(commitmentId) || commitmentId <= 0) {

            return res.status(400).json({
                success: false,
                message: "Invalid commitment ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Verify commitment ownership
        const [rows] = await connection.execute(
            `SELECT inv.round_id
             FROM COMMITMENT c
             JOIN INVITATION inv
             ON c.invitation_id = inv.invitation_id
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             WHERE c.commitment_id = ?
             AND i.user_id = ?`,
            [commitmentId, req.user.user_id]
        );

        if (rows.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Commitment not found"
            });
        }

        // Lock funding round
        const [rounds] = await connection.execute(
            `SELECT status
             FROM FUNDING_ROUND
             WHERE round_id = ?
             FOR UPDATE`,
            [rows[0].round_id]
        );

        if (rounds.length === 0 || rounds[0].status !== "Open") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Funding round is not open"
            });
        }

        // Only pending commitments can be withdrawn
        const [result] = await connection.execute(
            `UPDATE COMMITMENT
             SET status = 'Withdrawn',
                 decided_at = NOW()
             WHERE commitment_id = ?
             AND status = 'Pending'`,
            [commitmentId]
        );

        if (result.affectedRows === 0) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Only pending commitments can be withdrawn"
            });
        }

        await connection.commit();

        res.json({
            success: true,
            message: "Commitment withdrawn successfully"
        });

    } catch (error) {

        if (connection) await connection.rollback();
        next(error);

    } finally {

        if (connection) connection.release();
    }
}

//A. View funding round commitments
// ================= FOUNDER: VIEW COMMITMENTS =================

async function getRoundCommitments(req, res, next) {

    try {

        const roundId = Number(req.params.round_id);

        if (!Number.isSafeInteger(roundId) || roundId <= 0) {

            return res.status(400).json({
                success: false,
                message: "Invalid round ID"
            });
        }

        const [rows] = await db.execute(
            `SELECT c.*, i.investor_name, i.firm_name,
                    i.investor_id, fr.round_type
             FROM COMMITMENT c
             JOIN INVITATION inv
             ON c.invitation_id = inv.invitation_id
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             JOIN FUNDING_ROUND fr
             ON inv.round_id = fr.round_id
             WHERE fr.startup_id = ?
             AND fr.round_id = ?
             ORDER BY c.created_at DESC`,
            [req.startupId, roundId]
        );

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        next(error);
    }
}

//B. Reject a commitment
// ================= REJECT COMMITMENT =================

async function rejectCommitment(req, res, next) {

    let connection;

    try {

        const roundId = Number(req.params.round_id);
        const commitmentId = Number(req.params.commitment_id);

        if (
            !Number.isSafeInteger(roundId) || roundId <= 0 ||
            !Number.isSafeInteger(commitmentId) || commitmentId <= 0
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Check and lock funding round
        const [rounds] = await connection.execute(
            `SELECT status
             FROM FUNDING_ROUND
             WHERE round_id = ?
             AND startup_id = ?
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

        if (rounds[0].status !== "Open") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Funding round is not open"
            });
        }

        // Find commitment and investor details
        const [commitments] = await connection.execute(
            `SELECT c.status, i.user_id, c.amount
             FROM COMMITMENT c
             JOIN INVITATION inv
             ON c.invitation_id = inv.invitation_id
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             WHERE c.commitment_id = ?
             AND inv.round_id = ?
             FOR UPDATE`,
            [commitmentId, roundId]
        );

        if (commitments.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Commitment not found"
            });
        }

        if (commitments[0].status !== "Pending") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Only pending commitments can be rejected"
            });
        }

        // Update commitment status
        await connection.execute(
            `UPDATE COMMITMENT
             SET status = 'Rejected',
                 decided_at = NOW()
             WHERE commitment_id = ?`,
            [commitmentId]
        );

        // Notify investor
        if (commitments[0].user_id) {

            await connection.execute(
                `INSERT INTO NOTIFICATION
                 (user_id, title, message)
                 VALUES (?, ?, ?)`,
                [
                    commitments[0].user_id,
                    "Commitment rejected",
                    "Your investment commitment has been rejected."
                ]
            );
        }

        await connection.commit();

        res.json({
            success: true,
            message: "Commitment rejected successfully"
        });

    } catch (error) {

        if (connection) await connection.rollback();
        next(error);

    } finally {

        if (connection) connection.release();
    }
}

// ================= CONFIRM COMMITMENT =================

async function confirmCommitment(req, res, next) {

    let connection;

    try {

        const roundId = Number(req.params.round_id);
        const commitmentId = Number(req.params.commitment_id);

        if (
            !Number.isSafeInteger(roundId) || roundId <= 0 ||
            !Number.isSafeInteger(commitmentId) || commitmentId <= 0
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();


        // Lock startup and verify ownership
        const [startups] = await connection.execute(
            `SELECT startup_id
             FROM STARTUP
             WHERE startup_id = ?
             AND user_id = ?
             FOR UPDATE`,
            [req.startupId, req.user.user_id]
        );

        if (startups.length === 0) {

            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }


        // Lock funding round
        const [rounds] = await connection.execute(
            `SELECT round_id, startup_id, status,
                    round_type,
                    CAST(valuation AS CHAR) AS valuation,
                    CAST(target_amount AS CHAR) AS target_amount
             FROM FUNDING_ROUND
             WHERE round_id = ?
             AND startup_id = ?
             FOR UPDATE`,
            [roundId, req.startupId]
        );

        if (
            rounds.length === 0 ||
            rounds[0].status !== "Open" ||
            rounds[0].round_type === "Initial"
        ) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Valid open funding round required"
            });
        }


        // Find pending commitment
        const [commitments] = await connection.execute(
            `SELECT c.commitment_id, c.status,
                    CAST(c.amount AS CHAR) AS amount,
                    inv.investor_id, i.user_id
             FROM COMMITMENT c
             JOIN INVITATION inv
             ON c.invitation_id = inv.invitation_id
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             WHERE c.commitment_id = ?
             AND inv.round_id = ?
             AND inv.status = 'Accepted'
             FOR UPDATE`,
            [commitmentId, roundId]
        );

        if (commitments.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Commitment not found"
            });
        }

        const commitment = commitments[0];

        if (commitment.status !== "Pending") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Only pending commitments can be confirmed"
            });
        }


        // Create investment and recalculate ownership
        const result = await processInvestment(
            connection,
            rounds[0],
            commitment
        );


        // Confirm commitment
        await connection.execute(
            `UPDATE COMMITMENT
             SET status = 'Confirmed',
                 decided_at = NOW()
             WHERE commitment_id = ?`,
            [commitmentId]
        );


        // Notify investor
        if (commitment.user_id) {

            await connection.execute(
                `INSERT INTO NOTIFICATION
                 (user_id, title, message)
                 VALUES (?, ?, ?)`,
                [
                    commitment.user_id,
                    "Investment confirmed",
                    "Your commitment has been confirmed and equity updated."
                ]
            );
        }


        // Save all related operations together
        await connection.commit();

        res.json({
            success: true,
            message: "Investment confirmed successfully",
            data: result
        });

    } catch (error) {

        if (connection) await connection.rollback();

        if (error.code === "EQUITY_RULE") {

            return res.status(409).json({
                success: false,
                message: error.message
            });
        }

        if (error.code === "ER_DUP_ENTRY") {

            return res.status(409).json({
                success: false,
                message: "Investment already exists"
            });
        }

        next(error);

    } finally {

        if (connection) connection.release();
    }
}

module.exports = {
    submitCommitment,
    getMyCommitments,
    withdrawCommitment,
    getRoundCommitments,
    rejectCommitment,
    confirmCommitment
};