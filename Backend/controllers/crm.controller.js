const db = require("../config/db");

// ADD INVESTOR TO PIPELINE
exports.addPipeline = async (req, res, next) => {
    try {
        const { startup_id } = req.params;

        const {
            investor_name,
            investor_email,
            firm_name,
            expected_amount,
            stage,
            notes
        } = req.body;

        const [result] = await db.query(
            `INSERT INTO investor_pipeline
            (startup_id, investor_name, investor_email,
             firm_name, expected_amount, stage, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                startup_id,
                investor_name,
                investor_email || null,
                firm_name || null,
                expected_amount || 0,
                stage || "Identified",
                notes || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Investor added to pipeline",
            pipeline_id: result.insertId
        });
    } catch (error) {
        next(error);
    }
};

// VIEW STARTUP PIPELINE
exports.getPipeline = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `SELECT * FROM investor_pipeline
             WHERE startup_id = ?
             ORDER BY updated_at DESC`,
            [req.params.startup_id]
        );

        res.json({ success: true, data: rows });
    } catch (error) {
        next(error);
    }
};

// UPDATE PIPELINE ENTRY
exports.updatePipeline = async (req, res, next) => {
    try {
        const { pipeline_id } = req.params;

        const allowed = [
            "investor_name",
            "investor_email",
            "firm_name",
            "expected_amount",
            "stage",
            "notes"
        ];

        const fields = Object.keys(req.body)
            .filter(key => allowed.includes(key));

        if (!fields.length) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided"
            });
        }

        const values = fields.map(key => req.body[key]);

        const [result] = await db.query(
            `UPDATE investor_pipeline
             SET ${fields.map(key => `${key} = ?`).join(", ")}
             WHERE pipeline_id = ?`,
            [...values, pipeline_id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Pipeline entry not found"
            });
        }

        res.json({
            success: true,
            message: "Pipeline updated"
        });
    } catch (error) {
        next(error);
    }
};

// DELETE PIPELINE ENTRY
exports.deletePipeline = async (req, res, next) => {
    try {
        const [result] = await db.query(
            "DELETE FROM investor_pipeline WHERE pipeline_id = ?",
            [req.params.pipeline_id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Pipeline entry not found"
            });
        }

        res.json({
            success: true,
            message: "Pipeline entry deleted"
        });
    } catch (error) {
        next(error);
    }
};

// ADD FOLLOW-UP
exports.addFollowUp = async (req, res, next) => {
    try {
        const { pipeline_id } = req.params;

        const { title, activity_type, due_date, notes } = req.body;

        const [result] = await db.query(
            `INSERT INTO follow_up
            (pipeline_id, title, activity_type, due_date, notes)
            VALUES (?, ?, ?, ?, ?)`,
            [
                pipeline_id,
                title,
                activity_type,
                due_date,
                notes || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Follow-up created",
            follow_up_id: result.insertId
        });
    } catch (error) {
        next(error);
    }
};

// VIEW FOLLOW-UPS
exports.getFollowUps = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `SELECT f.*
             FROM follow_up f
             JOIN investor_pipeline p
             ON f.pipeline_id = p.pipeline_id
             WHERE p.startup_id = ?
             ORDER BY f.due_date ASC`,
            [req.params.startup_id]
        );

        const data = rows.map(row => ({
            ...row,
            overdue:
                row.status === "Pending" &&
                new Date(row.due_date) < new Date()
        }));

        res.json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

// UPDATE FOLLOW-UP
exports.updateFollowUp = async (req, res, next) => {
    try {
        const allowed = [
            "title",
            "activity_type",
            "due_date",
            "notes",
            "status"
        ];

        const fields = Object.keys(req.body)
            .filter(key => allowed.includes(key));

        if (!fields.length) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided"
            });
        }

        const values = fields.map(key => req.body[key]);

        const [result] = await db.query(
            `UPDATE follow_up
             SET ${fields.map(key => `${key} = ?`).join(", ")}
             WHERE follow_up_id = ?`,
            [...values, req.params.follow_up_id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Follow-up not found"
            });
        }

        res.json({
            success: true,
            message: "Follow-up updated"
        });
    } catch (error) {
        next(error);
    }
};

// DELETE FOLLOW-UP
exports.deleteFollowUp = async (req, res, next) => {
    try {
        const [result] = await db.query(
            "DELETE FROM follow_up WHERE follow_up_id = ?",
            [req.params.follow_up_id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Follow-up not found"
            });
        }

        res.json({
            success: true,
            message: "Follow-up deleted"
        });
    } catch (error) {
        next(error);
    }
};