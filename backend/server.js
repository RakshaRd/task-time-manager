const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const session = require("express-session");
const MySQLStore = require("express-mysql-session")(session);
require("dotenv").config();

const isProduction = process.env.NODE_ENV === "production";

const requiredEnvVars = ["DB_HOST", "DB_USER", "DB_NAME", "SESSION_SECRET"];
if (isProduction) {
    requiredEnvVars.push("CLIENT_ORIGIN");
}

const missingEnvVars = requiredEnvVars.filter(
    (key) => !process.env[key] || !String(process.env[key]).trim()
);

if (missingEnvVars.length > 0) {
    console.error(
        `Missing required environment variable(s): ${missingEnvVars.join(", ")}`
    );
    process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5001;
const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

if (isProduction) {
    app.set("trust proxy", 1);
}

// Security headers
app.use(
    helmet({
        crossOriginResourcePolicy: { policy: "cross-origin" }
    })
);

// Middleware
app.use(
    cors({
        origin: allowedOrigin,
        credentials: true
    })
);

app.use(express.json());

// MySQL session store
const sessionStore = new MySQLStore({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 3306,
    createDatabaseTable: true
});

app.use(
    session({
        key: "task_time_manager_session",
        secret: process.env.SESSION_SECRET,
        store: sessionStore,
        resave: false,
        saveUninitialized: false,
        cookie: {
            maxAge: 24 * 60 * 60 * 1000,
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax"
        }
    })
);

// Routes
const userRoutes = require("./routes/userRoutes");
const taskRoutes = require("./routes/taskRoutes");

app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);

// Test routes
app.get("/", (req, res) => {
    res.json({
        message: "Task Time Manager Backend is running!"
    });
});

app.get("/api/db-check", async (req, res) => {
    res.json({
        success: true,
        database: process.env.DB_NAME
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Backend running on port ${PORT} (${process.env.NODE_ENV || "development"})`);
});
