const jwt = require("jsonwebtoken");

// Verify whether the user is authenticated
function authenticate(req, res, next) {
    const token = req.cookies?.token;

    // Reject requests without a token
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Authentication required"
        });
    }

    try {
        // Verify token signature and expiration
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        // Store authenticated user details in request
        req.user = decoded;

        // Continue to the next middleware or controller
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired session"
        });
    }
}

module.exports = authenticate;