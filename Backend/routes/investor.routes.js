const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");

const {
    investorSchema,
    responseSchema
} = require("../validators/investor.validator");

const {
    getProfile,
    saveProfile,
    getInvestors
} = require("../controllers/investor.controller");

const {
    getMyInvitations,
    respondInvitation
} = require("../controllers/invitation.controller");


router.use(authenticate);


// Founders can discover investors
router.get(
    "/directory",
    authorize("founder"),
    getInvestors
);


// Investor-only routes
router.use(authorize("investor"));

router.get("/profile", getProfile);

router.put(
    "/profile",
    validate(investorSchema),
    saveProfile
);

router.get("/invitations", getMyInvitations);

router.patch(
    "/invitations/:invitation_id/respond",
    validate(responseSchema),
    respondInvitation
);


module.exports = router;