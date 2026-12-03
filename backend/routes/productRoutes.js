
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// GET: Fetch all products
router.get("/", async (req, res) => {
    try {
        const [products] = await db.query(
            "SELECT * FROM products ORDER BY id DESC"
        );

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

// POST: Add a new product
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

        const [result] = await db.query(
            `INSERT INTO products
            (product_name, category, stock, monthly_sales,
             purchase_price, selling_price, expiry_date)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                product_name,
                category || null,
                stock,
                monthly_sales,
                purchase_price || 0,
                selling_price || 0,
                expiry_date || null
            ]
        );

        res.status(201).json({
            status: "success",
            message: "Product added successfully",
            productId: result.insertId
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
