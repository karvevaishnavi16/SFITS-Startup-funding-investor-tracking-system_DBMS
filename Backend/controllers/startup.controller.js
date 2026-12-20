const db = require("../config/db");

// ================= GET INDUSTRIES =================

async function getIndustries(req, res, next) {
    try {
        const [rows] = await db.execute(
            "SELECT * FROM INDUSTRY ORDER BY industry_name"
        );

        res.json({ success: true, data: rows });

    } catch (error) {
        next(error);
    }
}


// ================= CREATE STARTUP =================

async function createStartup(req, res, next) {

    let connection;

    try {
        connection = await db.getConnection();

        const {
            startup_name,
            founded_year,
            stage,
            industry_id,
            city,
            state,
            country,
            snapshot
        } = req.body;

        // Start a database transaction
        await connection.beginTransaction();

        const [industries] = await connection.execute(
            "SELECT industry_id FROM INDUSTRY WHERE industry_id = ?",
            [industry_id]
        );

        if (industries.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Invalid industry"
            });
        }

        // Create startup using authenticated user's ID
        const [result] = await connection.execute(
            `INSERT INTO STARTUP
            (startup_name, founded_year, stage,
             industry_id, city, state, country, user_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                startup_name,
                founded_year,
                stage,
                industry_id,
                city,
                state,
                country,
                req.user.user_id
            ]
        );

        const startupId = result.insertId;

        // Create business snapshot if provided
        if (snapshot) {
            await connection.execute(
                `INSERT INTO STARTUP_SNAPSHOT
                (startup_id, business_model, problem_solving,
                 target_market, product_summary, revenue_model,
                 current_traction, future_plan, monthly_revenue,
                 customer_count, user_count, growth_percentage,
                 burn_rate)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    startupId,
                    snapshot.business_model ?? null,
                    snapshot.problem_solving ?? null,
                    snapshot.target_market ?? null,
                    snapshot.product_summary ?? null,
                    snapshot.revenue_model ?? null,
                    snapshot.current_traction ?? null,
                    snapshot.future_plan ?? null,
                    snapshot.monthly_revenue,
                    snapshot.customer_count,
                    snapshot.user_count,
                    snapshot.growth_percentage,
                    snapshot.burn_rate
                ]
            );
        }

        // Save all database changes
        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Startup created successfully",
            data: {
                startup_id: startupId
            }
        });

    } catch (error) {

        if (connection) await connection.rollback();

        next(error);

    } finally {

        // Return connection to the pool
        if (connection) connection.release();
    }
}


// ================= GET MY STARTUPS =================

async function getMyStartups(req, res, next) {

    try {
        const [rows] = await db.execute(
            `SELECT s.*, i.industry_name
             FROM STARTUP s
             LEFT JOIN INDUSTRY i
             ON s.industry_id = i.industry_id
             WHERE s.user_id = ?
             ORDER BY s.startup_id DESC`,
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


// ================= GET STARTUP DETAILS =================

async function getStartup(req, res, next) {

    try {
        const [startups] = await db.execute(
            `SELECT s.*, i.industry_name
             FROM STARTUP s
             LEFT JOIN INDUSTRY i
             ON s.industry_id = i.industry_id
             WHERE s.startup_id = ? AND s.user_id = ?`,
            [req.startupId, req.user.user_id]
        );

        if (startups.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Startup not found"
            });
        }

        const [snapshots] = await db.execute(
            `SELECT * FROM STARTUP_SNAPSHOT
             WHERE startup_id = ?`,
            [req.startupId]
        );

        res.json({
            success: true,
            data: {
                ...startups[0],
                snapshot: snapshots[0] || null
            }
        });

    } catch (error) {
        next(error);
    }
}


// ================= UPDATE STARTUP =================

async function updateStartup(req, res, next) {

    try {
        const {
            startup_name,
            founded_year,
            stage,
            industry_id,
            city,
            state,
            country
        } = req.body;

        const [industries] = await db.execute(
            "SELECT industry_id FROM INDUSTRY WHERE industry_id = ?",
            [industry_id]
        );

        if (industries.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid industry"
            });
        }

        await db.execute(
            `UPDATE STARTUP
             SET startup_name = ?,
                 founded_year = ?,
                 stage = ?,
                 industry_id = ?,
                 city = ?,
                 state = ?,
                 country = ?
             WHERE startup_id = ? AND user_id = ?`,
            [
                startup_name,
                founded_year,
                stage,
                industry_id,
                city,
                state,
                country,
                req.startupId,
                req.user.user_id
            ]
        );

        res.json({
            success: true,
            message: "Startup updated successfully"
        });

    } catch (error) {
        next(error);
    }
}

async function updateSnapshot(req, res, next) {
    try {
        const s = req.body;

        await db.execute(
            `INSERT INTO STARTUP_SNAPSHOT
            (startup_id, business_model, problem_solving,
             target_market, product_summary, revenue_model,
             current_traction, future_plan, monthly_revenue,
             customer_count, user_count, growth_percentage,
             burn_rate)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

             ON DUPLICATE KEY UPDATE
             business_model = VALUES(business_model),
             problem_solving = VALUES(problem_solving),
             target_market = VALUES(target_market),
             product_summary = VALUES(product_summary),
             revenue_model = VALUES(revenue_model),
             current_traction = VALUES(current_traction),
             future_plan = VALUES(future_plan),
             monthly_revenue = VALUES(monthly_revenue),
             customer_count = VALUES(customer_count),
             user_count = VALUES(user_count),
             growth_percentage = VALUES(growth_percentage),
             burn_rate = VALUES(burn_rate)`,

            [
                req.startupId,
                s.business_model ?? null,
                s.problem_solving ?? null,
                s.target_market ?? null,
                s.product_summary ?? null,
                s.revenue_model ?? null,
                s.current_traction ?? null,
                s.future_plan ?? null,
                s.monthly_revenue,
                s.customer_count,
                s.user_count,
                s.growth_percentage,
                s.burn_rate
            ]
        );

        res.json({
            success: true,
            message: "Business snapshot saved successfully"
        });

    } catch (error) {
        next(error);
    }
}

module.exports = {
    getIndustries,
    createStartup,
    getMyStartups,
    getStartup,
    updateStartup,
    updateSnapshot
};