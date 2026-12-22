const {
    getMyInvestments
} = require("../controllers/equity.controller");

const {
    commitmentSchema
} = require("../validators/commitment.validator");

const {
    submitCommitment,
    getMyCommitments,
    withdrawCommitment
} = require("../controllers/commitment.controller");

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

// Submit investment commitment
router.post(
    "/invitations/:invitation_id/commitment",
    validate(commitmentSchema),
    submitCommitment
);
// View investor commitments
router.get("/commitments", getMyCommitments);

// Withdraw pending commitment
router.patch(
    "/commitments/:commitment_id/withdraw",
    withdrawCommitment
);

// View confirmed investments
router.get("/investments", getMyInvestments);

module.exports = router;