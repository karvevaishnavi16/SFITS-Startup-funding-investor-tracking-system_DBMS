const { z } = require("zod");

// Validate basic startup information
const startupSchema = z.object({

    startup_name: z.string().trim().min(2).max(100),

    founded_year: z.number().int()
        .min(1900)
        .max(new Date().getFullYear()),

    stage: z.enum([
    "Pre-Seed",
    "Seed",
    "Series A",
    "Series B",
    "Series C"
]),

    industry_id: z.number().int().positive(),

    city: z.string().trim().min(1).max(50),

    state: z.string().trim().min(1).max(50),

    country: z.string().trim().min(1).max(50)

}).strict();


// Validate business and financial information
const snapshotSchema = z.object({

    business_model: z.string().trim().max(255).optional(),

    problem_solving: z.string().trim().max(255).optional(),

    target_market: z.string().trim().max(255).optional(),

    product_summary: z.string().trim().max(255).optional(),

    revenue_model: z.string().trim().max(255).optional(),

    current_traction: z.string().trim().max(255).optional(),

    future_plan: z.string().trim().max(255).optional(),

    monthly_revenue: z.number().int().nonnegative().default(0),

    customer_count: z.number().int().nonnegative().default(0),

    user_count: z.number().int().nonnegative().default(0),

    growth_percentage: z.number().min(-999.99).max(999.99).default(0),

    burn_rate: z.number().int().nonnegative().default(0)

}).strict();


// Combine startup and snapshot information
const createStartupSchema = startupSchema.extend({

    snapshot: snapshotSchema.optional()

});

module.exports = {
    startupSchema,
    snapshotSchema,
    createStartupSchema
};