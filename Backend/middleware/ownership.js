const db = require("../config/db");

// Check whether the logged-in user owns the startup
async function requireStartupOwner(req, res, next) {
    try {
        const startupId = Number(req.params.startup_id);

        if (!Number.isSafeInteger(startupId) || startupId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid startup ID"
            });
        }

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


// Check whether the logged-in founder owns the pipeline entry
async function requirePipelineOwner(req, res, next) {
    try {
        const pipelineId = Number(req.params.pipeline_id);

        if (!Number.isSafeInteger(pipelineId) || pipelineId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid pipeline ID"
            });
        }

        const [rows] = await db.query(
            `SELECT p.pipeline_id, p.startup_id
             FROM INVESTOR_PIPELINE p
             INNER JOIN STARTUP s
                ON p.startup_id = s.startup_id
             WHERE p.pipeline_id = ?
             AND s.user_id = ?`,
            [pipelineId, req.user.user_id]
        );

        if (rows.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Pipeline not found or access denied"
            });
        }

        req.pipelineId = pipelineId;
        req.startupId = rows[0].startup_id;

        next();

    } catch (error) {
        next(error);
    }
}


// Check whether the logged-in founder owns the follow-up
async function requireFollowUpOwner(req, res, next) {
    try {
        const followUpId = Number(req.params.follow_up_id);

        if (!Number.isSafeInteger(followUpId) || followUpId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid follow-up ID"
            });
        }

        const [rows] = await db.query(
            `SELECT f.follow_up_id, p.pipeline_id, p.startup_id
             FROM FOLLOW_UP f
             INNER JOIN INVESTOR_PIPELINE p
                ON f.pipeline_id = p.pipeline_id
             INNER JOIN STARTUP s
                ON p.startup_id = s.startup_id
             WHERE f.follow_up_id = ?
             AND s.user_id = ?`,
            [followUpId, req.user.user_id]
        );

        if (rows.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Follow-up not found or access denied"
            });
        }

        req.followUpId = followUpId;
        req.pipelineId = rows[0].pipeline_id;
        req.startupId = rows[0].startup_id;

        next();

    } catch (error) {
        next(error);
    }
}


// Export all ownership middleware
module.exports = requireStartupOwner;
module.exports.requirePipelineOwner = requirePipelineOwner;
module.exports.requireFollowUpOwner = requireFollowUpOwner;