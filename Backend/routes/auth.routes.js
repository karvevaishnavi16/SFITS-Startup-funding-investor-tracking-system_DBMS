const express = require("express");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const {
    signup,
    login,
    logout,
    getMe
} = require("../controllers/auth.controller");

const authenticate = require("../middleware/auth");
const validate = require("../middleware/validate");

const {
    signupSchema,
    loginSchema
} = require("../validators/auth.validator");


// Limit repeated authentication attempts
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many attempts. Try again later."
    }
});


// Public routes
router.post(
    "/signup",
    authLimiter,
    validate(signupSchema),
    signup
);

router.post(
    "/login",
    authLimiter,
    validate(loginSchema),
    login
);

router.post("/logout", logout);


// Protected route
router.get("/me", authenticate, getMe);


module.exports = router;