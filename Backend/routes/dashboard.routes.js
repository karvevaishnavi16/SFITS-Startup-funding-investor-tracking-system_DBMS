
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth");
const authorize = require("../middleware/authorize");

const {
    getFounderDashboard,
    getInvestorDashboard
} = require("../controllers/dashboard.controller");

router.use(authenticate);

router.get(
    "/founder",
    authorize("founder"),
    getFounderDashboard
);

router.get(
    "/investor",
    authorize("investor"),
    getInvestorDashboard
);

module.exports = router;
