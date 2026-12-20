const { z } = require("zod");

// Validate individual founder details
const founderSchema = z.object({

    founder_name: z.string().trim().min(2).max(100),

    founder_email: z.string().trim().email().max(100)
        .toLowerCase().optional(),

    founder_role: z.string().trim().min(2).max(50),

    initial_equity: z.number().min(0.01).max(100)
        .refine(
            value => Number(value.toFixed(2)) === value,
            "Maximum two decimal places allowed"
        )

}).strict();


// Validate a group of founders
const addFoundersSchema = z.object({

    founders: z.array(founderSchema).min(1)

}).strict();


// Validate editable founder details
const updateFounderSchema = z.object({

    founder_name: z.string().trim().min(2).max(100),

    founder_role: z.string().trim().min(2).max(50)

}).strict();


module.exports = {
    addFoundersSchema,
    updateFounderSchema
};