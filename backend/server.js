const productRoutes = require("./routes/productRoutes");
const aiRoutes = require("./routes/aiRoutes");
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const db = require("./config/db");

app.use(cors());
app.use(express.json());

app.use("/api/products", productRoutes);
app.use("/api/ai", aiRoutes);

// Server test
app.get("/", (req, res) => {
    res.json({
        status: "success",
        message: "STOCKRESCUE Backend is running!"
    });
});

// MySQL connection test
app.get("/api/db-test", async (req, res) => {
    try {
        const [rows] = await db.query("SELECT 1 AS result");

        res.json({
            status: "success",
            message: "MySQL connected successfully!",
            database: process.env.DB_NAME,
            result: rows[0].result
        });
    } catch (error) {
        console.error("Database error:", error.message);

        res.status(500).json({
            status: "error",
            message: "MySQL connection failed"
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`STOCKRESCUE server running on port ${PORT}`);
});
