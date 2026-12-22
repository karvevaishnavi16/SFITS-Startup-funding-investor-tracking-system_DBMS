const { z } = require("zod");

// Validate investment commitment amount
const commitmentSchema = z.object({

    amount: z.number().int().positive()

}).strict();

module.exports = { commitmentSchema };