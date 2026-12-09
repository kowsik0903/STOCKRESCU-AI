
const express = require("express");
const cors = require("cors");
const path = require("path");
const cookieParser = require("cookie-parser");
require("dotenv").config();

const app = express();
const db = require("./config/turso");

const productRoutes = require("./routes/productRoutes");
const aiRoutes = require("./routes/aiRoutes");
const authRoutes = require("./routes/authRoutes");
const chatRoutes = require("./routes/chatRoutes");

const allowedOrigins = [
    "http://127.0.0.1:5500",
    process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.use(express.json());
app.use(cookieParser());
// Serve STOCKRESCUE frontend
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.use("/api/products", productRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);

// Server test
app.get("/", (req, res) => {
    res.json({
        status: "success",
        message: "STOCKRESCUE Backend is running!"
    });
});

// MySQL connection test
// Turso connection test
app.get("/api/db-test", async (req, res) => {
    try {
        const result = await db.execute("SELECT 1 AS result");

        res.json({
            status: "success",
            message: "Turso connected successfully!",
            result: result.rows[0].result
        });
    } catch (error) {
        console.error("Database error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Turso connection failed"
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`STOCKRESCUE server running on port ${PORT}`);
});
