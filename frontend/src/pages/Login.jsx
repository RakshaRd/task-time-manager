import { useState } from "react";
import API from "../services/api";
import "../App.css";

function Login({ onLogin, onSwitchToProfile }) {
    const [employeeId, setEmployeeId] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const response = await API.post("/users/login", {
                employee_id: employeeId.trim(),
                password
            });

            if (response.data.success) {
                onLogin(response.data.user);
            }
        } catch (err) {
            setError(
                err.response?.data?.message || "Login failed."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="profile-page">
            <div className="profile-card">
                <h2>Employee Login</h2>
                <p>Enter your Employee ID and password to continue.</p>

                <form className="profile-form" onSubmit={handleLogin}>
                    <div className="profile-field">
                        <label htmlFor="login-employee-id">Employee ID</label>
                        <input
                            id="login-employee-id"
                            type="text"
                            placeholder="Enter your Employee ID"
                            value={employeeId}
                            onChange={(e) => setEmployeeId(e.target.value)}
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label htmlFor="login-password">Password</label>
                        <input
                            id="login-password"
                            type="password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    {error && <p className="auth-error">{error}</p>}

                    <button
                        className="profile-button"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? "Logging in..." : "Login"}
                    </button>
                </form>

                {onSwitchToProfile && (
                    <div className="auth-switch-inline">
                        <span>New employee?</span>
                        <button
                            type="button"
                            className="auth-link-button"
                            onClick={onSwitchToProfile}
                        >
                            Create Profile
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Login;
