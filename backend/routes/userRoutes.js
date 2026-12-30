const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const {
    createUser,
    getCurrentUser,
    loginUser,
    logoutUser
} = require("../controllers/userController");

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many login attempts. Please try again after 15 minutes."
    }
});

// Create employee profile
router.post("/", createUser);

// Login existing employee (rate-limited)
router.post("/login", loginLimiter, loginUser);

// Logout current employee
router.post("/logout", logoutUser);

// Get current logged-in employee
router.get("/me", getCurrentUser);

module.exports = router;
