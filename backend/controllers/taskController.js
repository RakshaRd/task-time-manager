
const pool = require("../config/db");

// Create a new task
const createTask = async (req, res) => {
    try {
        // Check employee session
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const {
            task_name,
            comment,
            expected_minutes
        } = req.body;

        // Validate task details
        if (!task_name || !expected_minutes) {
            return res.status(400).json({
                success: false,
                message: "Task name and expected completion time are required."
            });
        }

        if (
            !Number.isInteger(Number(expected_minutes)) ||
            Number(expected_minutes) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Expected completion time must be a positive number of minutes."
            });
        }

        // Insert task into MySQL
        const [result] = await pool.query(
            `INSERT INTO tasks
            (user_id, task_name, comment, expected_minutes, status, total_seconds)
            VALUES (?, ?, ?, ?, 'pending', 0)`,
            [
                req.session.userId,
                task_name.trim(),
                comment || "",
                Number(expected_minutes)
            ]
        );

        res.status(201).json({
            success: true,
            message: "Task created successfully.",
            taskId: result.insertId
        });

    } catch (error) {
        console.error("Create task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to create task."
        });
    }
};


// Get all tasks for the logged-in employee
const getTasks = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const [tasks] = await pool.query(
            `SELECT
                t.id,
                t.task_name,
                t.comment,
                t.expected_minutes,
                t.status,
                t.total_seconds,
                t.created_at,
                t.completed_at,
                (
                    SELECT l.start_time
                    FROM task_time_logs l
                    WHERE l.task_id = t.id AND l.end_time IS NULL
                    ORDER BY l.id DESC
                    LIMIT 1
                ) AS active_start_time,
                COALESCE((
                    SELECT GREATEST(TIMESTAMPDIFF(SECOND, l.start_time, NOW()), 0)
                    FROM task_time_logs l
                    WHERE l.task_id = t.id AND l.end_time IS NULL
                    ORDER BY l.id DESC
                    LIMIT 1
                ), 0) AS active_elapsed_seconds
             FROM tasks t
             WHERE t.user_id = ?
             ORDER BY t.created_at DESC`,
            [req.session.userId]
        );

        res.json({
            success: true,
            tasks: tasks
        });

    } catch (error) {
        console.error("Get tasks error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve tasks."
        });
    }
};



const startTask = async (req, res) => {
    const connection = await pool.getConnection();

    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;
        const taskId = Number(req.params.id);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        await connection.beginTransaction();

        // Lock the employee row to prevent concurrent task starts
        await connection.query(
            "SELECT id FROM users WHERE id = ? FOR UPDATE",
            [userId]
        );

        // Check whether another task is running
        const [activeTasks] = await connection.query(
            `SELECT id FROM tasks
             WHERE user_id = ? AND status = 'in_progress'`,
            [userId]
        );

        if (activeTasks.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Another task is already in progress. Pause or stop it first."
            });
        }

        // Check task ownership and status
        const [tasks] = await connection.query(
            `SELECT id, status FROM tasks
             WHERE id = ? AND user_id = ?
             FOR UPDATE`,
            [taskId, userId]
        );

        if (tasks.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        if (tasks[0].status !== "pending") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only pending tasks can be started."
            });
        }

        // Record timer start
        await connection.query(
            `INSERT INTO task_time_logs
             (task_id, start_time, end_time, duration_seconds)
             VALUES (?, NOW(), NULL, 0)`,
            [taskId]
        );

        // Update task status
        await connection.query(
            `UPDATE tasks
             SET status = 'in_progress'
             WHERE id = ? AND user_id = ?`,
            [taskId, userId]
        );

        await connection.commit();

        res.json({
            success: true,
            message: "Task started successfully."
        });

    } catch (error) {
        await connection.rollback();

        console.error("Start task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to start task."
        });

    } finally {
        connection.release();
    }
};


// Pause an in-progress task
const pauseTask = async (req, res) => {
    const connection = await pool.getConnection();

    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;
        const taskId = Number(req.params.id);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        await connection.beginTransaction();

        // Verify task ownership and lock row
        const [tasks] = await connection.query(
            `SELECT id, status, total_seconds FROM tasks
             WHERE id = ? AND user_id = ?
             FOR UPDATE`,
            [taskId, userId]
        );

        if (tasks.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        if (tasks[0].status !== "in_progress") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only in-progress tasks can be paused."
            });
        }

        // Find the currently open time log
        const [openLogs] = await connection.query(
            `SELECT id FROM task_time_logs
             WHERE task_id = ? AND end_time IS NULL
             ORDER BY id DESC
             LIMIT 1
             FOR UPDATE`,
            [taskId]
        );

        if (openLogs.length === 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "No active time log found for this task."
            });
        }

        const logId = openLogs[0].id;

        // Close time log and compute elapsed seconds using MySQL NOW()
        await connection.query(
            `UPDATE task_time_logs
             SET end_time = NOW(),
                 duration_seconds = GREATEST(TIMESTAMPDIFF(SECOND, start_time, NOW()), 0)
             WHERE id = ?`,
            [logId]
        );

        const [updatedLogs] = await connection.query(
            "SELECT duration_seconds FROM task_time_logs WHERE id = ?",
            [logId]
        );

        const elapsedSeconds = updatedLogs[0].duration_seconds || 0;

        // Accumulate elapsed seconds and mark task paused
        await connection.query(
            `UPDATE tasks
             SET total_seconds = COALESCE(total_seconds, 0) + ?,
                 status = 'paused'
             WHERE id = ? AND user_id = ?`,
            [elapsedSeconds, taskId, userId]
        );

        await connection.commit();

        res.json({
            success: true,
            message: "Task paused successfully.",
            elapsed_seconds: elapsedSeconds
        });

    } catch (error) {
        await connection.rollback();

        console.error("Pause task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to pause task."
        });

    } finally {
        connection.release();
    }
};


// Resume a paused task
const resumeTask = async (req, res) => {
    const connection = await pool.getConnection();

    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;
        const taskId = Number(req.params.id);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        await connection.beginTransaction();

        // Lock the employee row to prevent concurrent task starts/resumes
        await connection.query(
            "SELECT id FROM users WHERE id = ? FOR UPDATE",
            [userId]
        );

        // Check whether another task is currently in_progress
        const [activeTasks] = await connection.query(
            `SELECT id FROM tasks
             WHERE user_id = ? AND status = 'in_progress'`,
            [userId]
        );

        if (activeTasks.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Another task is already in progress. Pause or stop it first."
            });
        }

        // Check task ownership and status
        const [tasks] = await connection.query(
            `SELECT id, status FROM tasks
             WHERE id = ? AND user_id = ?
             FOR UPDATE`,
            [taskId, userId]
        );

        if (tasks.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        if (tasks[0].status !== "paused") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only paused tasks can be resumed."
            });
        }

        // Record new timer start
        await connection.query(
            `INSERT INTO task_time_logs
             (task_id, start_time, end_time, duration_seconds)
             VALUES (?, NOW(), NULL, 0)`,
            [taskId]
        );

        // Update task status
        await connection.query(
            `UPDATE tasks
             SET status = 'in_progress'
             WHERE id = ? AND user_id = ?`,
            [taskId, userId]
        );

        await connection.commit();

        res.json({
            success: true,
            message: "Task resumed successfully."
        });

    } catch (error) {
        await connection.rollback();

        console.error("Resume task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to resume task."
        });

    } finally {
        connection.release();
    }
};


// Stop an in-progress or paused task and mark it completed
const stopTask = async (req, res) => {
    const connection = await pool.getConnection();

    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;
        const taskId = Number(req.params.id);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        await connection.beginTransaction();

        // Verify task ownership and lock row
        const [tasks] = await connection.query(
            `SELECT id, status, total_seconds FROM tasks
             WHERE id = ? AND user_id = ?
             FOR UPDATE`,
            [taskId, userId]
        );

        if (tasks.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        const taskStatus = tasks[0].status;

        if (taskStatus === "completed") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Task is already completed."
            });
        }

        if (taskStatus !== "in_progress" && taskStatus !== "paused") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only in-progress or paused tasks can be stopped."
            });
        }

        let elapsedSeconds = 0;

        if (taskStatus === "in_progress") {
            const [openLogs] = await connection.query(
                `SELECT id FROM task_time_logs
                 WHERE task_id = ? AND end_time IS NULL
                 ORDER BY id DESC
                 LIMIT 1
                 FOR UPDATE`,
                [taskId]
            );

            if (openLogs.length === 0) {
                await connection.rollback();

                return res.status(409).json({
                    success: false,
                    message: "No active time log found for this task."
                });
            }

            const logId = openLogs[0].id;

            await connection.query(
                `UPDATE task_time_logs
                 SET end_time = NOW(),
                     duration_seconds = GREATEST(TIMESTAMPDIFF(SECOND, start_time, NOW()), 0)
                 WHERE id = ?`,
                [logId]
            );

            const [updatedLogs] = await connection.query(
                "SELECT duration_seconds FROM task_time_logs WHERE id = ?",
                [logId]
            );

            elapsedSeconds = updatedLogs[0].duration_seconds || 0;
        }

        // Accumulate elapsed seconds (0 if paused), mark completed, set completed_at
        await connection.query(
            `UPDATE tasks
             SET total_seconds = COALESCE(total_seconds, 0) + ?,
                 status = 'completed',
                 completed_at = NOW()
             WHERE id = ? AND user_id = ?`,
            [elapsedSeconds, taskId, userId]
        );

        await connection.commit();

        res.json({
            success: true,
            message: "Task stopped and marked as completed.",
            elapsed_seconds: elapsedSeconds
        });

    } catch (error) {
        await connection.rollback();

        console.error("Stop task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to stop task."
        });

    } finally {
        connection.release();
    }
};


// Create a manual completed task entry
const createManualTask = async (req, res) => {
    const connection = await pool.getConnection();

    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;
        const { task_name, start_time, end_time, comment } = req.body;

        if (!task_name || !task_name.trim() || !start_time || !end_time) {
            return res.status(400).json({
                success: false,
                message: "Task name, start time, and end time are required."
            });
        }

        const startDate = new Date(start_time);
        const endDate = new Date(end_time);

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime())
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid start time or end time."
            });
        }

        if (endDate.getTime() <= startDate.getTime()) {
            return res.status(400).json({
                success: false,
                message: "End time must be later than start time."
            });
        }

        const durationSeconds = Math.floor(
            (endDate.getTime() - startDate.getTime()) / 1000
        );

        if (durationSeconds <= 0) {
            return res.status(400).json({
                success: false,
                message: "Task duration must be at least 1 second."
            });
        }

        await connection.beginTransaction();

        const [taskResult] = await connection.query(
            `INSERT INTO tasks
             (user_id, task_name, comment, expected_minutes, status, total_seconds, completed_at)
             VALUES (?, ?, ?, 0, 'completed', ?, ?)`,
            [
                userId,
                task_name.trim(),
                comment ? comment.trim() : "",
                durationSeconds,
                endDate
            ]
        );

        const taskId = taskResult.insertId;

        await connection.query(
            `INSERT INTO task_time_logs
             (task_id, start_time, end_time, duration_seconds)
             VALUES (?, ?, ?, ?)`,
            [taskId, startDate, endDate, durationSeconds]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Manual task added successfully.",
            taskId,
            duration_seconds: durationSeconds
        });

    } catch (error) {
        await connection.rollback();

        console.error("Create manual task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to add manual task."
        });

    } finally {
        connection.release();
    }
};


// Update task name and comment
const updateTask = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;
        const taskId = Number(req.params.id);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        const { task_name, comment } = req.body;

        if (!task_name || typeof task_name !== "string" || !task_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Task name is required."
            });
        }

        const [existingTasks] = await pool.query(
            "SELECT id FROM tasks WHERE id = ? AND user_id = ?",
            [taskId, userId]
        );

        if (existingTasks.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        await pool.query(
            `UPDATE tasks
             SET task_name = ?, comment = ?
             WHERE id = ? AND user_id = ?`,
            [
                task_name.trim(),
                typeof comment === "string" ? comment.trim() : "",
                taskId,
                userId
            ]
        );

        res.json({
            success: true,
            message: "Task updated successfully."
        });

    } catch (error) {
        console.error("Update task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to update task."
        });
    }
};


// Get today's dashboard summary (Asia/Kolkata) for the logged-in user
const getDashboardSummary = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const userId = req.session.userId;

        // Determine today's calendar boundaries in Asia/Kolkata (+05:30)
        const [boundaryRows] = await pool.query(
            `SELECT
                DATE_FORMAT(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 330 MINUTE), '%Y-%m-%d 00:00:00') AS today_start,
                DATE_FORMAT(DATE_ADD(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 330 MINUTE), INTERVAL 1 DAY), '%Y-%m-%d 00:00:00') AS tomorrow_start`
        );

        const { today_start: todayStart, tomorrow_start: tomorrowStart } = boundaryRows[0];

        // Fetch all work sessions for this user that overlap today's Asia/Kolkata day
        const [sessionRows] = await pool.query(
            `SELECT
                UNIX_TIMESTAMP(GREATEST(l.start_time, ?)) AS clamped_start_sec,
                UNIX_TIMESTAMP(LEAST(COALESCE(l.end_time, NOW()), ?)) AS clamped_end_sec
             FROM task_time_logs l
             INNER JOIN tasks t ON t.id = l.task_id
             WHERE t.user_id = ?
               AND l.start_time < ?
               AND COALESCE(l.end_time, NOW()) > ?
             ORDER BY clamped_start_sec ASC, clamped_end_sec ASC`,
            [todayStart, tomorrowStart, userId, tomorrowStart, todayStart]
        );

        // Merge overlapping intervals to avoid double counting and compute break gaps
        let productiveSeconds = 0;
        let breakSeconds = 0;

        const validIntervals = sessionRows
            .map((row) => ({
                start: Number(row.clamped_start_sec),
                end: Number(row.clamped_end_sec)
            }))
            .filter((item) => item.end > item.start);

        if (validIntervals.length > 0) {
            let currentStart = validIntervals[0].start;
            let currentEnd = validIntervals[0].end;

            for (let i = 1; i < validIntervals.length; i++) {
                const next = validIntervals[i];

                if (next.start > currentEnd) {
                    // Closed interval -> add productive time and record break gap
                    productiveSeconds += currentEnd - currentStart;
                    breakSeconds += next.start - currentEnd;
                    currentStart = next.start;
                    currentEnd = next.end;
                } else {
                    // Overlapping or contiguous interval -> merge without double counting
                    currentEnd = Math.max(currentEnd, next.end);
                }
            }

            productiveSeconds += currentEnd - currentStart;
        }

        // Count tasks completed today (Asia/Kolkata)
        const [completedRows] = await pool.query(
            `SELECT COUNT(*) AS completed_tasks
             FROM tasks
             WHERE user_id = ?
               AND status = 'completed'
               AND completed_at >= ?
               AND completed_at < ?`,
            [userId, todayStart, tomorrowStart]
        );

        const completedTasks = Number(completedRows[0]?.completed_tasks || 0);

        res.json({
            success: true,
            summary: {
                productive_seconds: productiveSeconds,
                break_seconds: breakSeconds,
                completed_tasks: completedTasks,
                timezone: "Asia/Kolkata"
            }
        });

    } catch (error) {
        console.error("Dashboard summary error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to load dashboard summary."
        });
    }
};


module.exports = {
    createTask,
    createManualTask,
    getTasks,
    getDashboardSummary,
    updateTask,
    startTask,
    pauseTask,
    resumeTask,
    stopTask
};
