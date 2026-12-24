// ================= IMPORTS =================

const investorRoutes = require("./routes/investor.routes");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const path = require("path");

const db = require("./config/db");
const startupRoutes = require("./routes/startup.routes");
const authRoutes = require("./routes/auth.routes");
const errorHandler = require("./middleware/errorHandler");

const crmRoutes = require("./routes/crm.routes");

const dashboardRoutes = require("./routes/dashboard.routes");
const notificationRoutes = require("./routes/notification.routes");
const app = express();


// ================= CONFIGURATION =================

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing");
}


// ================= MIDDLEWARE =================

// Keep the browser policy narrow while allowing the assets used by the current UI.
// Tailwind's CDN build requires eval; inline JavaScript remains blocked.
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            baseUri: ["'self'"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            scriptSrc: ["'self'", "https://cdn.tailwindcss.com", "https://cdn.jsdelivr.net", "'unsafe-eval'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
            fontSrc: ["'self'", "https://cdn.jsdelivr.net", "data:"],
            imgSrc: ["'self'", "data:"],
            connectSrc: ["'self'"],
            formAction: ["'self'"]
        }
    }
}));

// Parse incoming JSON requests
app.use(express.json({ limit: "100kb" }));

// Read authentication cookies
app.use(cookieParser());


// ================= API ROUTES =================

// Check whether backend and database are working
app.get("/api/health", async (req, res, next) => {
    try {
        await db.query("SELECT 1");

        res.json({
            success: true,
            message: "SFITS v2 backend is running",
            database: "Connected"
        });

    } catch (error) {
        next(error);
    }
});

// Authentication APIs
app.use("/api/auth", authRoutes);
app.use("/api/startups", startupRoutes);
app.use("/api/investors", investorRoutes);
app.use("/api/crm", crmRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
// ================= FRONTEND =================

// Serve HTML, CSS, JavaScript and other frontend files
app.use(
    express.static(
        path.join(__dirname, "../Frontend")
    )
);


// ================= ERROR HANDLING =================

// Handle requests to nonexistent routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

// Handle unexpected backend errors
app.use(errorHandler);


// ================= START SERVER =================

async function startServer() {
    try {

        // Verify database connection
        await db.query("SELECT 1");

        console.log("Database connected successfully");

        app.listen(PORT, "127.0.0.1", () => {
            console.log(`SFITS v2 running on port ${PORT}`);
            console.log("Authentication routes registered");
        });

    } catch (error) {

        console.error(
            "Server startup failed:",
            error.message
        );

        await db.end();
        process.exitCode = 1;
    }
}

startServer();
