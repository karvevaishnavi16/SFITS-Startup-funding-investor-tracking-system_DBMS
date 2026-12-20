const { z } = require("zod");

const investorSchema = z.object({

    investor_name: z.string().trim().min(2).max(100),

    firm_name: z.string().trim().min(2).max(100),

    investor_type: z.enum([
        "VC",
        "Angel",
        "Corporate",
        "Private Equity",
        "Hedge Fund",
        "Family Office",
        "Government",
        "Accelerator",
        "Incubator",
        "Crowdfunding"
    ]),

    country: z.string().trim().min(2).max(50),

    is_visible: z.boolean().default(true)

}).strict();


const invitationSchema = z.object({

    investor_id: z.number().int().positive()

}).strict();


const responseSchema = z.object({

    status: z.enum(["Accepted", "Declined"])

}).strict();


module.exports = {
    investorSchema,
    invitationSchema,
    responseSchema
};