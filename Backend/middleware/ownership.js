const db = require("../config/db");

// Check whether the logged-in user owns the startup
async function requireStartupOwner(req, res, next) {

    try {

        const startupId = Number(req.params.startup_id);

        // Validate startup ID
        if (!Number.isSafeInteger(startupId) || startupId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid startup ID"
            });
        }

        // Check startup ownership
        const [rows] = await db.query(
            `SELECT startup_id
             FROM STARTUP
             WHERE startup_id = ?
             AND user_id = ?`,
            [startupId, req.user.user_id]
        );

        if (rows.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Startup not found or access denied"
            });
        }

        req.startupId = startupId;

        next();

    } catch (error) {

        next(error);

    }
}

module.exports = requireStartupOwner;