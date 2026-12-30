const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const pool = require("../config/db");

async function hasIndexWithColumns(tableName, expectedCols, requireUnique = false) {
    const [rows] = await pool.query(
        `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
         ORDER BY INDEX_NAME, SEQ_IN_INDEX`,
        [tableName]
    );

    const byIndex = new Map();
    for (const row of rows) {
        if (requireUnique && row.NON_UNIQUE !== 0) continue;
        if (!byIndex.has(row.INDEX_NAME)) {
            byIndex.set(row.INDEX_NAME, []);
        }
        byIndex.get(row.INDEX_NAME).push(row.COLUMN_NAME);
    }

    for (const [, cols] of byIndex.entries()) {
        if (
            cols.length >= expectedCols.length &&
            expectedCols.every((col, idx) => cols[idx] === col)
        ) {
            return true;
        }
    }
    return false;
}

async function runMigration() {
    try {
        // 1. Unique constraint on users.email
        const hasEmailUnique = await hasIndexWithColumns("users", ["email"], true);
        if (hasEmailUnique) {
            console.log("Skipped: unique constraint on users(email) already exists.");
        } else {
            const [dupEmails] = await pool.query(
                `SELECT email, COUNT(*) AS count
                 FROM users
                 WHERE email IS NOT NULL
                 GROUP BY email
                 HAVING count > 1`
            );

            if (dupEmails.length > 0) {
                console.warn(
                    "Warning: duplicate emails found, skipping unique constraint:",
                    dupEmails
                );
            } else {
                await pool.query(
                    "ALTER TABLE users ADD UNIQUE INDEX unique_users_email (email)"
                );
                console.log("Applied: added UNIQUE INDEX unique_users_email on users(email).");
            }
        }

        // 2. Composite index on tasks(user_id, status)
        const hasUserStatusIdx = await hasIndexWithColumns("tasks", ["user_id", "status"]);
        if (hasUserStatusIdx) {
            console.log("Skipped: index on tasks(user_id, status) already exists.");
        } else {
            await pool.query(
                "ALTER TABLE tasks ADD INDEX idx_tasks_user_status (user_id, status)"
            );
            console.log("Applied: added INDEX idx_tasks_user_status on tasks(user_id, status).");
        }

        // 3. Composite index on tasks(user_id, completed_at)
        const hasUserCompletedIdx = await hasIndexWithColumns("tasks", ["user_id", "completed_at"]);
        if (hasUserCompletedIdx) {
            console.log("Skipped: index on tasks(user_id, completed_at) already exists.");
        } else {
            await pool.query(
                "ALTER TABLE tasks ADD INDEX idx_tasks_user_completed (user_id, completed_at)"
            );
            console.log(
                "Applied: added INDEX idx_tasks_user_completed on tasks(user_id, completed_at)."
            );
        }

        // 4. Composite index on task_time_logs(task_id, end_time)
        const hasTaskEndIdx = await hasIndexWithColumns("task_time_logs", ["task_id", "end_time"]);
        if (hasTaskEndIdx) {
            console.log("Skipped: index on task_time_logs(task_id, end_time) already exists.");
        } else {
            await pool.query(
                "ALTER TABLE task_time_logs ADD INDEX idx_logs_task_end (task_id, end_time)"
            );
            console.log(
                "Applied: added INDEX idx_logs_task_end on task_time_logs(task_id, end_time)."
            );
        }
    } catch (error) {
        console.error("Schema migration error:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

runMigration();
