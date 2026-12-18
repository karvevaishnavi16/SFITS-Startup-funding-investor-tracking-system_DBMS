const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

// Cookie configuration
const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
};


// ================= SIGNUP =================

async function signup(req, res, next) {

    try {

        const { username, email, password, role } = req.body;

        // Check whether email is already registered
        const [existingUsers] = await db.execute(
            "SELECT user_id FROM USERS WHERE email = ?",
            [email]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Convert plaintext password into a secure hash
        const hashedPassword = await bcrypt.hash(password, 12);

        // Insert new user into database
        const [result] = await db.execute(
            `INSERT INTO USERS
            (username, email, password, role)
            VALUES (?, ?, ?, ?)`,
            [username, email, hashedPassword, role]
        );

        return res.status(201).json({
            success: true,
            message: "Account created successfully",
            data: {
                user_id: result.insertId,
                username,
                email,
                role
            }
        });

    } catch (error) {

        // Handle duplicate email during simultaneous requests
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        next(error);
    }
}


// ================= LOGIN =================

async function login(req, res, next) {

    try {

        const { email, password } = req.body;

        // Find user using email
        const [users] = await db.execute(
            `SELECT user_id, username, email, password, role
             FROM USERS
             WHERE email = ?`,
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = users[0];

        // Compare entered password with stored hash
        const isValidPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (
            !isValidPassword ||
            !["founder", "investor"].includes(user.role)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Generate signed JWT
        const token = jwt.sign(
            {
                user_id: user.user_id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: "8h"
            }
        );

        // Store JWT inside a secure browser cookie
        res.cookie("token", token, {
            ...cookieOptions,
            maxAge: 8 * 60 * 60 * 1000
        });

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user_id: user.user_id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        next(error);
    }
}


// ================= LOGOUT =================

function logout(req, res) {

    // Remove authentication cookie
    res.clearCookie("token", cookieOptions);

    return res.status(200).json({
        success: true,
        message: "Logout successful"
    });
}


// ================= CURRENT USER =================

async function getMe(req, res, next) {

    try {

        // User ID comes from verified JWT
        const [users] = await db.execute(
            `SELECT user_id, username, email, role, created_at
             FROM USERS
             WHERE user_id = ?`,
            [req.user.user_id]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: users[0]
        });

    } catch (error) {
        next(error);
    }
}


module.exports = {
    signup,
    login,
    logout,
    getMe
};