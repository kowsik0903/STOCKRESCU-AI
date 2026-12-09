
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/turso");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: 24 * 60 * 60 * 1000
};

function createToken(user) {
    return jwt.sign(
        {
            id: user.id,
            name: user.name,
            email: user.email
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );
}

// REGISTER
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                status: "error",
                message: "Name, email and password are required"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                status: "error",
                message: "Password must contain at least 8 characters"
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        const existing = await db.execute({
            sql: "SELECT id FROM users WHERE email = ?",
            args: [cleanEmail]
        });

        if (existing.rows.length > 0) {
            return res.status(409).json({
                status: "error",
                message: "An account with this email already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await db.execute({
            sql: `INSERT INTO users (name, email, password)
                  VALUES (?, ?, ?)`,
            args: [cleanName, cleanEmail, hashedPassword]
        });

        const user = {
            id: Number(result.lastInsertRowid),
            name: cleanName,
            email: cleanEmail
        };

        const token = createToken(user);

        res.cookie("token", token, cookieOptions);

        res.status(201).json({
            status: "success",
            message: "Account created successfully",
            user
        });

    } catch (error) {
        console.error("Registration error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Unable to create account"
        });
    }
});

// LOGIN

router.post("/login", async (req, res) => {
    const loginStart = Date.now();

    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                status: "error",
                message: "Email and password are required"
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        // 1. Measure Turso database query
        const dbStart = Date.now();

        const result = await db.execute({
            sql: "SELECT * FROM users WHERE email = ?",
            args: [cleanEmail]
        });

        console.log("LOGIN DB QUERY:", Date.now() - dbStart, "ms");

        if (result.rows.length === 0) {
            return res.status(401).json({
                status: "error",
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        // 2. Measure bcrypt password verification
        const bcryptStart = Date.now();

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        console.log("LOGIN BCRYPT:", Date.now() - bcryptStart, "ms");

        if (!passwordMatch) {
            return res.status(401).json({
                status: "error",
                message: "Invalid email or password"
            });
        }

        // Upgrade older bcrypt hashes to cost factor 10
const currentRounds = bcrypt.getRounds(user.password);

if (currentRounds > 10) {
    const upgradedPassword = await bcrypt.hash(password, 10);

    await db.execute({
        sql: "UPDATE users SET password = ? WHERE id = ?",
        args: [upgradedPassword, user.id]
    });

    console.log("PASSWORD HASH UPGRADED TO COST 10");
}

        // 3. Create JWT
        const token = createToken({
            id: Number(user.id),
            name: user.name,
            email: user.email
        });

        res.cookie("token", token, cookieOptions);

        console.log("LOGIN TOTAL:", Date.now() - loginStart, "ms");

        res.json({
            status: "success",
            message: "Login successful",
            user: {
                id: Number(user.id),
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);
        console.log("LOGIN FAILED AFTER:", Date.now() - loginStart, "ms");

        res.status(500).json({
            status: "error",
            message: "Unable to log in"
        });
    }
});


// CURRENT LOGGED-IN USER
router.get("/me", authMiddleware, (req, res) => {
    res.json({
        status: "success",
        user: req.user
    });
});

// LOGOUT
router.post("/logout", (req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    });

    res.json({
        status: "success",
        message: "Logged out successfully"
    });
});

module.exports = router;
