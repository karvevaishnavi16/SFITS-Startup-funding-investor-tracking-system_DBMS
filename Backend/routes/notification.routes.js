
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth");

const {
    getNotifications,
    getUnreadCount,
    markNotificationRead,
    markAllNotificationsRead
} = require("../controllers/notification.controller");

router.use(authenticate);

router.get("/", getNotifications);
router.get("/unread-count", getUnreadCount);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notification_id/read", markNotificationRead);

module.exports = router;
