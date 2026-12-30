const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const pool = require("../config/db");

async function migrateAddPasswordHash() {
    try {
        const [columns] = await pool.query(
            `SELECT COLUMN_NAME
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'users'
               AND COLUMN_NAME = 'password_hash'`
        );

        if (columns.length > 0) {
            console.log("Migration skipped: 'password_hash' column already exists on 'users'.");
            return;
        }

        await pool.query(
            `ALTER TABLE users
             ADD COLUMN password_hash VARCHAR(255) NULL AFTER phone_number`
        );

        console.log("Migration applied: added 'password_hash VARCHAR(255) NULL' to 'users'.");
    } catch (error) {
        console.error("Migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

migrateAddPasswordHash();
