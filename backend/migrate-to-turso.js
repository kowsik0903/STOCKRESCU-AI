
require("dotenv").config();

const mysqlDb = require("./config/db");
const turso = require("./config/turso");

function formatValue(value, column) {
    if (value instanceof Date) {
        const pad = n => String(n).padStart(2, "0");

        const formatted =
            `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}` +
            ` ${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;

        return column === "expiry_date"
            ? formatted.substring(0, 10)
            : formatted;
    }

    return value ?? null;
}

async function copyTable(tx, table, columns, rows) {
    if (rows.length === 0) {
        console.log(`${table}: 0 records`);
        return;
    }

    const placeholders = columns.map(() => "?").join(", ");

    const sql = `
        INSERT INTO ${table} (${columns.join(", ")})
        VALUES (${placeholders})
    `;

    for (const row of rows) {
        const args = columns.map(column =>
            formatValue(row[column], column)
        );

        await tx.execute({ sql, args });
    }

    console.log(`${table}: ${rows.length} records copied`);
}

async function migrate() {
    let tx;

    try {
        console.log("Reading records from local MySQL...");

        const [users] = await mysqlDb.query(
            "SELECT * FROM users ORDER BY id"
        );

        const [products] = await mysqlDb.query(
            "SELECT * FROM products ORDER BY id"
        );

        const [sessions] = await mysqlDb.query(
            "SELECT * FROM chat_sessions ORDER BY id"
        );

        const [messages] = await mysqlDb.query(
            "SELECT * FROM chat_messages ORDER BY id"
        );

        console.log("Local MySQL records:");
        console.log("Users:", users.length);
        console.log("Products:", products.length);
        console.log("Chat sessions:", sessions.length);
        console.log("Chat messages:", messages.length);

        // Prevent accidental duplicate migration.
        const tables = [
            "users",
            "products",
            "chat_sessions",
            "chat_messages"
        ];

        for (const table of tables) {
            const result = await turso.execute(
                `SELECT COUNT(*) AS total FROM ${table}`
            );

            if (Number(result.rows[0].total) > 0) {
                throw new Error(
                    `Turso table ${table} is not empty. Migration stopped.`
                );
            }
        }

        console.log("Turso tables are empty. Starting migration...");

        tx = await turso.transaction("write");

        await copyTable(tx, "users", [
            "id", "name", "email", "password", "created_at"
        ], users);

        await copyTable(tx, "products", [
            "id", "product_name", "category", "stock",
            "monthly_sales", "purchase_price", "selling_price",
            "expiry_date", "created_at", "user_id"
        ], products);

        await copyTable(tx, "chat_sessions", [
            "id", "user_id", "client_chat_id", "title", "created_at"
        ], sessions);

        await copyTable(tx, "chat_messages", [
            "id", "chat_id", "sender", "content", "created_at"
        ], messages);

        await tx.commit();
        tx = null;

        console.log("\nMigration completed successfully!");

       } catch (error) {
        if (tx) {
            await tx.rollback();
        }

        console.error("\nMigration failed:", error);

        process.exitCode = 1;

    } finally {
        if (tx) {
            tx.close();
        }

        await mysqlDb.end();
        await turso.close();
    }
}

migrate();
