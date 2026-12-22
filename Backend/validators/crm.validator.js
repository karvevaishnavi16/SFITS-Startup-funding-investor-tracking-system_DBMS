const { z } = require("zod");

const pipelineSchema = z.object({
    investor_name: z.string().min(2).max(100),
    investor_email: z.string().email().optional().or(z.literal("")),
    firm_name: z.string().max(100).optional(),
    expected_amount: z.number().int().nonnegative().optional(),
    stage: z.enum([
        "Identified",
        "Contacted",
        "Meeting",
        "Interested",
        "Committed",
        "Passed"
    ]).optional(),
    notes: z.string().optional()
});

const pipelineUpdateSchema = pipelineSchema.partial();

const followUpSchema = z.object({
    title: z.string().min(2).max(150),
    activity_type: z.enum(["Call", "Email", "Meeting", "Other"]),
    due_date: z.string().min(1),
    notes: z.string().optional()
});

const followUpUpdateSchema = followUpSchema.partial().extend({
    status: z.enum(["Pending", "Completed", "Cancelled"]).optional()
});

module.exports = {
    pipelineSchema,
    pipelineUpdateSchema,
    followUpSchema,
    followUpUpdateSchema
};