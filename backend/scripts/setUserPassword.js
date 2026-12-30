const path = require("path");
const readline = require("readline");
const bcrypt = require("bcryptjs");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const pool = require("../config/db");

function askText(question) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

function askHidden(question) {
    return new Promise((resolve) => {
        const stdin = process.stdin;
        const stdout = process.stdout;
        stdout.write(question);

        if (!stdin.isTTY) {
            const rl = readline.createInterface({ input: stdin });
            rl.once("line", (line) => {
                rl.close();
                stdout.write("\n");
                resolve(line);
            });
            return;
        }

        let input = "";
        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding("utf8");

        const onData = (ch) => {
            if (ch === "\r" || ch === "\n" || ch === "\u0004") {
                stdin.setRawMode(false);
                stdin.pause();
                stdin.removeListener("data", onData);
                stdout.write("\n");
                resolve(input);
            } else if (ch === "\u0003") {
                stdin.setRawMode(false);
                stdout.write("\n");
                process.exit(1);
            } else if (ch === "\u007f" || ch === "\b") {
                if (input.length > 0) {
                    input = input.slice(0, -1);
                }
            } else {
                input += ch;
            }
        };

        stdin.on("data", onData);
    });
}

async function run() {
    try {
        const employeeId = await askText("Enter Employee ID: ");
        if (!employeeId) {
            console.error("Employee ID is required.");
            process.exitCode = 1;
            return;
        }

        const [users] = await pool.query(
            "SELECT id, employee_id, full_name FROM users WHERE employee_id = ?",
            [employeeId]
        );

        if (users.length === 0) {
            console.error("No employee found with that Employee ID.");
            process.exitCode = 1;
            return;
        }

        const password = await askHidden("Enter new password (min 8 chars): ");
        if (!password || password.length < 8) {
            console.error("Password must be at least 8 characters long.");
            process.exitCode = 1;
            return;
        }

        const confirmPassword = await askHidden("Confirm new password: ");
        if (password !== confirmPassword) {
            console.error("Passwords do not match.");
            process.exitCode = 1;
            return;
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await pool.query(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            [passwordHash, users[0].id]
        );

        console.log(
            `Password updated successfully for employee ${users[0].employee_id} (${users[0].full_name}).`
        );
    } catch (error) {
        console.error("Failed to update password:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

run();
