
const express = require("express");
const router = express.Router();
const db = require("../config/turso");
const authMiddleware = require("../middleware/authMiddleware");

// Protect all product routes
router.use(authMiddleware);

// GET: Fetch only logged-in retailer's products
router.get("/", async (req, res) => {
    try {
        const result = await db.execute({
            sql: "SELECT * FROM products WHERE user_id = ? ORDER BY id DESC",
            args: [req.user.id]
        });

        const products = result.rows;

        res.json({
            status: "success",
            count: products.length,
            products
        });

    } catch (error) {
        console.error("Fetch products error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Unable to fetch products"
        });
    }
});

// POST: Add product for logged-in retailer
router.post("/", async (req, res) => {
    try {
        const {
            product_name,
            category,
            stock,
            monthly_sales,
            purchase_price,
            selling_price,
            expiry_date
        } = req.body;

        if (!product_name || stock == null || monthly_sales == null) {
            return res.status(400).json({
                status: "error",
                message: "Product name, stock and monthly sales are required"
            });
        }

        const result = await db.execute({
            sql: `INSERT INTO products
                (user_id, product_name, category, stock, monthly_sales,
                 purchase_price, selling_price, expiry_date)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
                req.user.id,
                product_name,
                category || null,
                stock,
                monthly_sales,
                purchase_price ?? 0,
                selling_price ?? 0,
                expiry_date || null
            ]
        });

        res.status(201).json({
            status: "success",
            message: "Product added successfully",
            productId: Number(result.lastInsertRowid)
        });

    } catch (error) {
        console.error("Add product error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Unable to add product"
        });
    }
});

module.exports = router;
