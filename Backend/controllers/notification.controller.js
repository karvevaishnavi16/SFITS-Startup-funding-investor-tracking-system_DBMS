
const db = require("../config/db");

// View notifications belonging to the logged-in user
async function getNotifications(req, res, next) {
    try {
        const [notifications] = await db.execute(
            `SELECT notification_id, title, message, is_read, created_at
             FROM NOTIFICATION
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 100`,
            [req.user.user_id]
        );

        return res.status(200).json({
            success: true,
            data: notifications
        });
    } catch (error) {
        next(error);
    }
}


// Get unread notification count
async function getUnreadCount(req, res, next) {
    try {
        const [rows] = await db.execute(
            `SELECT COUNT(*) AS unread_count
             FROM NOTIFICATION
             WHERE user_id = ? AND is_read = 0`,
            [req.user.user_id]
        );

        return res.status(200).json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        next(error);
    }
}


// Mark one notification as read
async function markNotificationRead(req, res, next) {
    try {
        const [result] = await db.execute(
            `UPDATE NOTIFICATION
             SET is_read = 1
             WHERE notification_id = ?
               AND user_id = ?`,
            [req.params.notification_id, req.user.user_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read"
        });
    } catch (error) {
        next(error);
    }
}


// Mark all notifications as read
async function markAllNotificationsRead(req, res, next) {
    try {
        await db.execute(
            `UPDATE NOTIFICATION
             SET is_read = 1
             WHERE user_id = ? AND is_read = 0`,
            [req.user.user_id]
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read"
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getNotifications,
    getUnreadCount,
    markNotificationRead,
    markAllNotificationsRead
};
