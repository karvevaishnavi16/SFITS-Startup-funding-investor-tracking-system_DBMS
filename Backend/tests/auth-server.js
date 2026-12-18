const express = require("express");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const db = require("../config/db");
const authRoutes = require("../routes/auth.routes");
const errorHandler = require("../middleware/errorHandler");

const authenticate = require("../middleware/auth");
const authorize = require("../middleware/authorize");

const app = express();

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing");
}

// ================= MIDDLEWARE =================

app.use(helmet());
app.use(express.json());
app.use(cookieParser());


// ================= ROUTES =================

// Health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "SFITS backend is running"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);


// ================= RBAC TEST ROUTES =================

// Allow only founders
app.get(
    "/api/test/founder",
    authenticate,
    authorize("founder"),
    (req, res) => {
        res.json({
            success: true,
            message: "Founder access granted"
        });
    }
);

// Allow only investors
app.get(
    "/api/test/investor",
    authenticate,
    authorize("investor"),
    (req, res) => {
        res.json({
            success: true,
            message: "Investor access granted"
        });
    }
);


// ================= ERROR HANDLING =================

app.use(errorHandler);


// ================= START SERVER =================

const PORT = 5001;

async function startServer() {
    try {
        await db.query("SELECT 1");

        console.log("Database connected successfully");

        app.listen(PORT, "127.0.0.1", () => {
            console.log(`Auth test server running on port ${PORT}`);
            console.log("RBAC test routes registered");
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        await db.end();
        process.exitCode = 1;
    }
}

startServer();