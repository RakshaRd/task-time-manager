const bcrypt = require("bcryptjs");
const pool = require("../config/db");

const BCRYPT_SALT_ROUNDS = 12;

// Create a new user profile
const createUser = async (req, res) => {
    try {
        const {
            full_name,
            designation,
            employee_id,
            email,
            phone_number,
            password,
            confirm_password
        } = req.body;

        if (
            !full_name ||
            !designation ||
            !employee_id ||
            !email ||
            !phone_number ||
            !password ||
            !confirm_password
        ) {
            return res.status(400).json({
                success: false,
                message: "All profile and password fields are required."
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long."
            });
        }

        if (password !== confirm_password) {
            return res.status(400).json({
                success: false,
                message: "Password and Confirm Password do not match."
            });
        }

        const trimmedEmployeeId = String(employee_id).trim();
        const trimmedEmail = String(email).trim();

        const [existingUser] = await pool.query(
            "SELECT id FROM users WHERE employee_id = ? OR email = ?",
            [trimmedEmployeeId, trimmedEmail]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Employee ID or email already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

        const [result] = await pool.query(
            `INSERT INTO users
            (full_name, designation, employee_id, email, phone_number, password_hash)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                String(full_name).trim(),
                String(designation).trim(),
                trimmedEmployeeId,
                trimmedEmail,
                String(phone_number).trim(),
                passwordHash
            ]
        );

        req.session.userId = result.insertId;

        req.session.save((err) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: "Profile created, but session could not be saved."
                });
            }

            res.status(201).json({
                success: true,
                message: "User profile created successfully.",
                userId: result.insertId
            });
        });

    } catch (error) {
        console.error("Create user error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to create user profile."
        });
    }
};

// Get currently logged-in user from session
const getCurrentUser = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "User is not logged in."
            });
        }

        const [rows] = await pool.query(
            `SELECT id, full_name, designation,
                    employee_id, email, phone_number
             FROM users
             WHERE id = ?`,
            [req.session.userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User profile not found."
            });
        }

        res.json({
            success: true,
            user: rows[0]
        });

    } catch (error) {
        console.error("Get current user error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve current user."
        });
    }
};

// Login existing employee with Employee ID and password
const loginUser = async (req, res) => {
    try {
        const { employee_id, password } = req.body;

        if (!employee_id || !password || typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Employee ID and password are required."
            });
        }

        const [rows] = await pool.query(
            `SELECT id, full_name, designation, employee_id, email, phone_number, password_hash
             FROM users
             WHERE employee_id = ?`,
            [String(employee_id).trim()]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid Employee ID or password."
            });
        }

        const userRow = rows[0];

        if (!userRow.password_hash) {
            return res.status(403).json({
                success: false,
                message: "Password setup is required for this account. Please contact your administrator."
            });
        }

        const isPasswordValid = await bcrypt.compare(password, userRow.password_hash);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid Employee ID or password."
            });
        }

        const safeUser = {
            id: userRow.id,
            full_name: userRow.full_name,
            designation: userRow.designation,
            employee_id: userRow.employee_id,
            email: userRow.email,
            phone_number: userRow.phone_number
        };

        req.session.userId = userRow.id;

        req.session.save((err) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: "Unable to create login session."
                });
            }

            res.json({
                success: true,
                message: "Login successful.",
                user: safeUser
            });
        });

    } catch (error) {
        console.error("Login error:", error.message);

        res.status(500).json({
            success: false,
            message: "Login failed."
        });
    }
};

// Logout current employee
const logoutUser = (req, res) => {
    const isProduction = process.env.NODE_ENV === "production";
    const clearSessionCookie = () => {
        res.clearCookie("task_time_manager_session", {
            path: "/",
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax"
        });
    };

    if (!req.session) {
        clearSessionCookie();
        return res.json({
            success: true,
            message: "Logged out successfully."
        });
    }

    req.session.destroy((err) => {
        if (err) {
            console.error("Logout error:", err.message);
            return res.status(500).json({
                success: false,
                message: "Failed to log out."
            });
        }

        clearSessionCookie();
        res.json({
            success: true,
            message: "Logged out successfully."
        });
    });
};

module.exports = {
    createUser,
    getCurrentUser,
    loginUser,
    logoutUser
};
