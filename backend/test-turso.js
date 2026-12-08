
require("dotenv").config();

const turso = require("./config/turso");

async function testConnection() {
    try {
        const result = await turso.execute("SELECT 1 AS connection_test");

        console.log("Turso Connected Successfully!");
        console.log("Test result:", result.rows[0].connection_test);

    } catch (error) {
        console.error("Turso Connection Failed:", error.message);
    } finally {
        turso.close();
    }
}

testConnection();
