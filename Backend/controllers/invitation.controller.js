const db = require("../config/db");


// ================= SEND INVITATION =================

async function sendInvitation(req, res, next) {

    let connection;

    try {

        const roundId = Number(req.params.round_id);
        const { investor_id } = req.body;

        if (!Number.isSafeInteger(roundId) || roundId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid round ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();


        // Check funding round
        const [rounds] = await connection.execute(
            `SELECT round_id, status, round_type
             FROM FUNDING_ROUND
             WHERE round_id = ? AND startup_id = ?
             FOR UPDATE`,
            [roundId, req.startupId]
        );

        if (
            rounds.length === 0 ||
            rounds[0].status !== "Open" ||
            rounds[0].round_type === "Initial"
        ) {

            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Valid open funding round required"
            });
        }


        // Check registered and visible investor
        const [investors] = await connection.execute(
            `SELECT i.user_id FROM INVESTOR i
             JOIN USERS u ON i.user_id = u.user_id
             WHERE i.investor_id = ?
             AND i.is_visible = 1
             AND u.role = 'investor'`,
            [investor_id]
        );

        if (investors.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Investor not available"
            });
        }


        // Create invitation
        const [result] = await connection.execute(
            `INSERT INTO INVITATION
             (round_id, investor_id)
             VALUES (?, ?)`,
            [roundId, investor_id]
        );


        // Get startup name for notification
        const [startup] = await connection.execute(
            `SELECT startup_name FROM STARTUP
             WHERE startup_id = ?`,
            [req.startupId]
        );


        // Notify investor
        await connection.execute(
            `INSERT INTO NOTIFICATION
             (user_id, title, message)
             VALUES (?, ?, ?)`,
            [
                investors[0].user_id,
                "New funding invitation",
                `${startup[0].startup_name} invited you to a funding round`
            ]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Invitation sent successfully",
            data: {
                invitation_id: result.insertId
            }
        });

    } catch (error) {

        if (connection) await connection.rollback();

        // Unique constraint prevents duplicate invitations
        if (error.code === "ER_DUP_ENTRY") {

            return res.status(409).json({
                success: false,
                message: "Investor has already been invited"
            });
        }

        next(error);

    } finally {

        if (connection) connection.release();
    }
}


// ================= FOUNDER: VIEW SENT INVITATIONS =================

async function getRoundInvitations(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT inv.*, i.investor_name, i.firm_name
             FROM INVITATION inv
             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id
             JOIN FUNDING_ROUND fr
             ON inv.round_id = fr.round_id
             WHERE fr.round_id = ?
             AND fr.startup_id = ?`,
            [req.params.round_id, req.startupId]
        );

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        next(error);
    }
}


// ================= INVESTOR: VIEW RECEIVED INVITATIONS =================

async function getMyInvitations(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT inv.invitation_id,
                    inv.status,
                    inv.invited_at,
                    inv.responded_at,
                    fr.round_id,
                    fr.round_type,
                    fr.valuation,
                    fr.target_amount,
                    fr.amount_raised,
                    fr.status AS round_status,
                    s.startup_name

             FROM INVITATION inv

             JOIN INVESTOR i
             ON inv.investor_id = i.investor_id

             JOIN FUNDING_ROUND fr
             ON inv.round_id = fr.round_id

             JOIN STARTUP s
             ON fr.startup_id = s.startup_id

             WHERE i.user_id = ?
             ORDER BY inv.invited_at DESC`,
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


// ================= ACCEPT OR DECLINE INVITATION =================

async function respondInvitation(req, res, next) {

    let connection;

    try {

        const invitationId = Number(req.params.invitation_id);
        const { status } = req.body;

        if (!Number.isSafeInteger(invitationId) || invitationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid invitation ID"
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();


        // Check that invitation belongs to logged-in investor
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


        // Check and lock funding round
        const [rounds] = await connection.execute(
            `SELECT status, startup_id
             FROM FUNDING_ROUND
             WHERE round_id = ?
             FOR UPDATE`,
            [invitations[0].round_id]
        );

        if (rounds.length === 0 || rounds[0].status !== "Open") {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Funding round is no longer open"
            });
        }


        // Only pending invitations can be updated
        const [result] = await connection.execute(
            `UPDATE INVITATION
             SET status = ?, responded_at = NOW()
             WHERE invitation_id = ?
             AND status = 'Pending'`,
            [status, invitationId]
        );

        if (result.affectedRows === 0) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Invitation already responded to"
            });
        }


        // Find founder to notify
        const [startup] = await connection.execute(
            `SELECT user_id, startup_name
             FROM STARTUP
             WHERE startup_id = ?`,
            [rounds[0].startup_id]
        );

        if (startup[0]?.user_id) {

            await connection.execute(
                `INSERT INTO NOTIFICATION
                 (user_id, title, message)
                 VALUES (?, ?, ?)`,
                [
                    startup[0].user_id,
                    `Invitation ${status.toLowerCase()}`,
                    `An investor responded to the invitation for ${startup[0].startup_name}`
                ]
            );
        }

        await connection.commit();

        res.json({
            success: true,
            message: `Invitation ${status.toLowerCase()} successfully`
        });

    } catch (error) {

        if (connection) await connection.rollback();
        next(error);

    } finally {

        if (connection) connection.release();
    }
}


module.exports = {
    sendInvitation,
    getRoundInvitations,
    getMyInvitations,
    respondInvitation
};