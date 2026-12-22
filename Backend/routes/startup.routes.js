const {
    getCapTable,
    getEquityHistory
} = require("../controllers/equity.controller");

const {
    getRoundCommitments,
    rejectCommitment,
    confirmCommitment
} = require("../controllers/commitment.controller");

const {
    invitationSchema
} = require("../validators/investor.validator");

const {
    sendInvitation,
    getRoundInvitations
} = require("../controllers/invitation.controller");

const {
    fundingSchema
} = require("../validators/funding.validator");

const {
    getRounds,
    createRound,
    closeRound
} = require("../controllers/funding.controller");

const {
    addFoundersSchema,
    updateFounderSchema
} = require("../validators/founder.validator");

const {
    getFounders,
    addFounders,
    updateFounder
} = require("../controllers/founder.controller");

const express = require("express");

const router = express.Router();

const authenticate = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const requireStartupOwner = require("../middleware/ownership");

const {
    startupSchema,
    createStartupSchema,
    snapshotSchema
} = require("../validators/startup.validator");

const {
    getIndustries,
    createStartup,
    getMyStartups,
    getStartup,
    updateStartup,
    updateSnapshot
} = require("../controllers/startup.controller");


// Available to authenticated users
router.get("/industries", authenticate, getIndustries);


// All routes below require founder access
router.use(authenticate);
router.use(authorize("founder"));


// Create startup
router.post(
    "/",
    validate(createStartupSchema),
    createStartup
);


// View owned startups
router.get("/my", getMyStartups);


// View specific startup
router.get(
    "/:startup_id",
    requireStartupOwner,
    getStartup
);


// Update startup
router.put(
    "/:startup_id",
    requireStartupOwner,
    validate(startupSchema),
    updateStartup
);

router.put(
    "/:startup_id/snapshot",
    requireStartupOwner,
    validate(snapshotSchema),
    updateSnapshot
);

// Get founders of a startup
router.get(
    "/:startup_id/founders",
    requireStartupOwner,
    getFounders
);


// Initialize founders and their equity
router.post(
    "/:startup_id/founders",
    requireStartupOwner,
    validate(addFoundersSchema),
    addFounders
);


// Update founder details
router.patch(
    "/:startup_id/founders/:founder_id",
    requireStartupOwner,
    validate(updateFounderSchema),
    updateFounder
);

// View funding rounds
router.get(
    "/:startup_id/rounds",
    requireStartupOwner,
    getRounds
);


// Create funding round
router.post(
    "/:startup_id/rounds",
    requireStartupOwner,
    validate(fundingSchema),
    createRound
);


// Close funding round
router.patch(
    "/:startup_id/rounds/:round_id/close",
    requireStartupOwner,
    closeRound
); 

// Send invitation
router.post(
    "/:startup_id/rounds/:round_id/invitations",
    requireStartupOwner,
    validate(invitationSchema),
    sendInvitation
);


// View sent invitations
router.get(
    "/:startup_id/rounds/:round_id/invitations",
    requireStartupOwner,
    getRoundInvitations
);

// View commitments received for a funding round
router.get(
    "/:startup_id/rounds/:round_id/commitments",
    requireStartupOwner,
    getRoundCommitments
);

// Reject an investment commitment
router.patch(
    "/:startup_id/rounds/:round_id/commitments/:commitment_id/reject",
    requireStartupOwner,
    rejectCommitment
);

// Confirm commitment and automatically update equity
router.patch(
    "/:startup_id/rounds/:round_id/commitments/:commitment_id/confirm",
    requireStartupOwner,
    confirmCommitment
);

// Current startup ownership
router.get(
    "/:startup_id/cap-table",
    requireStartupOwner,
    getCapTable
);

// Historical ownership records
router.get(
    "/:startup_id/equity-history",
    requireStartupOwner,
    getEquityHistory
);

module.exports = router;