const db = require("../config/db");


// ================= GET FOUNDERS =================

async function getFounders(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT founder_id, founder_name, founder_email,
                    founder_role, initial_equity
             FROM FOUNDER
             WHERE startup_id = ?`,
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


// ================= ADD FOUNDERS =================

async function addFounders(req, res, next) {

    let connection;

    try {

        const { founders } = req.body;

        // Calculate total ownership in hundredths of a percent
        const totalEquity = founders.reduce(
            (sum, founder) =>
                sum + Math.round(founder.initial_equity * 100),
            0
        );

        if (totalEquity !== 10000) {

            return res.status(400).json({
                success: false,
                message: "Total founder equity must equal 100%"
            });

        }

        connection = await db.getConnection();

        await connection.beginTransaction();


        // Lock the startup while initializing ownership
        const [startups] = await connection.execute(
            `SELECT startup_id
             FROM STARTUP
             WHERE startup_id = ? AND user_id = ?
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


        // Check whether founders already exist
        const [existingFounders] = await connection.execute(
            `SELECT founder_id FROM FOUNDER
             WHERE startup_id = ?`,
            [req.startupId]
        );


        // Check whether funding rounds already exist
        const [existingRounds] = await connection.execute(
            `SELECT round_id FROM FUNDING_ROUND
             WHERE startup_id = ?`,
            [req.startupId]
        );


        if (
            existingFounders.length > 0 ||
            existingRounds.length > 0
        ) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Initial ownership has already been established or funding rounds exist"
            });

        }


        // Retrieve the startup owner's email
        const [users] = await connection.execute(
            `SELECT email FROM USERS
             WHERE user_id = ?`,
            [req.user.user_id]
        );

        const ownerEmail = users[0]?.email.toLowerCase();


        // Create one initial ownership round
        const [round] = await connection.execute(
            `INSERT INTO FUNDING_ROUND
            (round_type, round_date, valuation,
             total_amount_raised, target_amount,
             amount_raised, status, startup_id)

             VALUES ('Initial', CURDATE(), 0, 0, 0, 0, 'Closed', ?)`,
            [req.startupId]
        );

        const roundId = round.insertId;


        // Use the same timestamp for the entire ownership snapshot
        const [time] = await connection.query(
            "SELECT NOW() AS snapshot_time"
        );

        const snapshotTime = time[0].snapshot_time;


        // Insert every founder
        for (const founder of founders) {

            // Link only the authenticated owner's own account
            const founderUserId =
                founder.founder_email === ownerEmail
                    ? req.user.user_id
                    : null;

            const [result] = await connection.execute(
                `INSERT INTO FOUNDER
                (founder_name, founder_email, founder_role,
                 initial_equity, startup_id, user_id)

                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    founder.founder_name,
                    founder.founder_email ?? null,
                    founder.founder_role,
                    founder.initial_equity,
                    req.startupId,
                    founderUserId
                ]
            );


            // Record initial ownership
            await connection.execute(
                `INSERT INTO EQUITY_HISTORY
                (startup_id, round_id, founder_id,
                 investor_id, equity_percentage, recorded_at)

                 VALUES (?, ?, ?, NULL, ?, ?)`,
                [
                    req.startupId,
                    roundId,
                    result.insertId,
                    founder.initial_equity,
                    snapshotTime
                ]
            );

        }


        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Founders and initial ownership created successfully"
        });

    } catch (error) {

        if (connection) await connection.rollback();

        next(error);

    } finally {

        if (connection) connection.release();

    }
}


// ================= UPDATE FOUNDER =================

async function updateFounder(req, res, next) {

    try {

        const founderId = Number(req.params.founder_id);

        if (!Number.isSafeInteger(founderId) || founderId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid founder ID"
            });
        }

        const { founder_name, founder_role } = req.body;

        const [founders] = await db.execute(
            `SELECT founder_id FROM FOUNDER
             WHERE founder_id = ? AND startup_id = ?`,
            [founderId, req.startupId]
        );

        if (founders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Founder not found"
            });
        }

        await db.execute(
            `UPDATE FOUNDER
             SET founder_name = ?, founder_role = ?
             WHERE founder_id = ? AND startup_id = ?`,
            [
                founder_name,
                founder_role,
                founderId,
                req.startupId
            ]
        );

        res.json({
            success: true,
            message: "Founder updated successfully"
        });

    } catch (error) {

        next(error);

    }
}


module.exports = {
    getFounders,
    addFounders,
    updateFounder
};