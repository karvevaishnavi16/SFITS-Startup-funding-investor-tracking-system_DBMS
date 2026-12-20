const { z } = require("zod");

const fundingSchema = z.object({

    round_type: z.enum([
        "Pre-Seed",
        "Seed",
        "Series A",
        "Series B",
        "Series C"
    ]),

    valuation: z.number().int().positive()
        .max(Number.MAX_SAFE_INTEGER),

    target_amount: z.number().int().positive()
        .max(Number.MAX_SAFE_INTEGER)

}).strict();

module.exports = { fundingSchema };