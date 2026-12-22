const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");

const requireStartupOwner = require("../middleware/ownership");

const {
    requirePipelineOwner,
    requireFollowUpOwner
} = require("../middleware/ownership");

const {
    pipelineSchema,
    pipelineUpdateSchema,
    followUpSchema,
    followUpUpdateSchema
} = require("../validators/crm.validator");

const {
    addPipeline,
    getPipeline,
    updatePipeline,
    deletePipeline,
    addFollowUp,
    getFollowUps,
    updateFollowUp,
    deleteFollowUp
} = require("../controllers/crm.controller");

router.use(authenticate);
router.use(authorize("founder"));

// Investor pipeline
router.post(
    "/startups/:startup_id/pipeline",
    requireStartupOwner,
    validate(pipelineSchema),
    addPipeline
);

router.get(
    "/startups/:startup_id/pipeline",
    requireStartupOwner,
    getPipeline
);

router.patch(
    "/pipeline/:pipeline_id",
    requirePipelineOwner,
    validate(pipelineUpdateSchema),
    updatePipeline
);

router.delete(
    "/pipeline/:pipeline_id",
    requirePipelineOwner,
    deletePipeline
);

// Follow-ups
router.post(
    "/pipeline/:pipeline_id/follow-ups",
    requirePipelineOwner,
    validate(followUpSchema),
    addFollowUp
);

router.get(
    "/startups/:startup_id/follow-ups",
    requireStartupOwner,
    getFollowUps
);

router.patch(
    "/follow-ups/:follow_up_id",
    requireFollowUpOwner,
    validate(followUpUpdateSchema),
    updateFollowUp
);

router.delete(
    "/follow-ups/:follow_up_id",
    requireFollowUpOwner,
    deleteFollowUp
);

module.exports = router;