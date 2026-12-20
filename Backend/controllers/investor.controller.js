const db = require("../config/db");


// ================= GET INVESTOR PROFILE =================

async function getProfile(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT * FROM INVESTOR
             WHERE user_id = ?`,
            [req.user.user_id]
        );

        res.json({
            success: true,
            data: rows[0] || null
        });

    } catch (error) {
        next(error);
    }
}


// ================= CREATE OR UPDATE PROFILE =================

async function saveProfile(req, res, next) {

    let connection;

    try {

        const {
            investor_name,
            firm_name,
            investor_type,
            country,
            is_visible
        } = req.body;

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Prevent duplicate profiles during simultaneous requests
        await connection.execute(
            `SELECT user_id FROM USERS
             WHERE user_id = ?
             FOR UPDATE`,
            [req.user.user_id]
        );

        const [existing] = await connection.execute(
            `SELECT investor_id FROM INVESTOR
             WHERE user_id = ?`,
            [req.user.user_id]
        );

        if (existing.length > 1) {

            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Multiple investor profiles found"
            });
        }

        if (existing.length === 0) {

            // Create new profile
            await connection.execute(
                `INSERT INTO INVESTOR
                 (investor_name, firm_name, investor_type,
                  country, user_id, is_visible)

                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    investor_name,
                    firm_name,
                    investor_type,
                    country,
                    req.user.user_id,
                    is_visible
                ]
            );

        } else {

            // Update existing profile
            await connection.execute(
                `UPDATE INVESTOR
                 SET investor_name = ?,
                     firm_name = ?,
                     investor_type = ?,
                     country = ?,
                     is_visible = ?
                 WHERE user_id = ?`,
                [
                    investor_name,
                    firm_name,
                    investor_type,
                    country,
                    is_visible,
                    req.user.user_id
                ]
            );
        }

        await connection.commit();

        res.json({
            success: true,
            message: "Investor profile saved successfully"
        });

    } catch (error) {

        if (connection) await connection.rollback();
        next(error);

    } finally {

        if (connection) connection.release();
    }
}


// ================= INVESTOR DIRECTORY =================

async function getInvestors(req, res, next) {

    try {

        const [rows] = await db.execute(
            `SELECT i.investor_id, i.investor_name,
                    i.firm_name, i.investor_type, i.country
             FROM INVESTOR i
             JOIN USERS u ON i.user_id = u.user_id
             WHERE i.is_visible = 1
             AND u.role = 'investor'
             ORDER BY i.investor_name`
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
    getProfile,
    saveProfile,
    getInvestors
};