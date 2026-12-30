
const express = require("express");

const router = express.Router();

const {
    createTask,
    createManualTask,
    getTasks,
    getDashboardSummary,
    updateTask,
    startTask,
    pauseTask,
    resumeTask,
    stopTask
} = require("../controllers/taskController");

// Create a new task
router.post("/", createTask);

// Create a manual task entry
router.post("/manual", createManualTask);

// Get today's dashboard summary
router.get("/summary", getDashboardSummary);

// Get all employee tasks
router.get("/", getTasks);

// Update task name and comment
router.put("/:id", updateTask);

// Start a task
router.post("/:id/start", startTask);

// Pause a task
router.post("/:id/pause", pauseTask);

// Resume a task
router.post("/:id/resume", resumeTask);

// Stop a task
router.post("/:id/stop", stopTask);

module.exports = router;
