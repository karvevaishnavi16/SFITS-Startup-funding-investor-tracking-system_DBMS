const { z } = require("zod");

// Rules for signup data
const signupSchema = z.object({

    username: z.string().trim().min(2).max(100),

    email: z.string().trim().email().max(100).toLowerCase(),

    password: z.string()
        .min(8, "Password must contain at least 8 characters")
        .regex(/[A-Za-z]/, "Password must contain a letter")
        .regex(/[0-9]/, "Password must contain a number")
        .refine(
            value => Buffer.byteLength(value, "utf8") <= 72,
            "Password is too long"
        ),

    role: z.enum(["founder", "investor"])

});

// Rules for login data
const loginSchema = z.object({

    email: z.string().trim().email().max(100).toLowerCase(),

    password: z.string().min(1).refine(
        value => Buffer.byteLength(value, "utf8") <= 72,
        "Password is too long"
    )

});

module.exports = { signupSchema, loginSchema };