import { useState } from "react";
import API from "../services/api";
import "../App.css";

function Profile({ onProfileCreated }) {
    const [formData, setFormData] = useState({
        full_name: "",
        designation: "",
        employee_id: "",
        email: "",
        phone_number: "",
        password: "",
        confirm_password: ""
    });

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData({
            ...formData,
            [name]: value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");
        setError("");

        if (formData.password.length < 8) {
            setError("Password must be at least 8 characters long.");
            return;
        }

        if (formData.password !== formData.confirm_password) {
            setError("Password and Confirm Password do not match.");
            return;
        }

        setLoading(true);

        try {
            const response = await API.post("/users", formData);
            setMessage(response.data.message);

            setFormData({
                full_name: "",
                designation: "",
                employee_id: "",
                email: "",
                phone_number: "",
                password: "",
                confirm_password: ""
            });

            if (response.data.success && onProfileCreated) {
                await onProfileCreated();
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to save profile."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="profile-page">
            <div className="profile-card">

                <h2>Create Employee Profile</h2>
                <p>Enter your details to get started.</p>

                <form
                    className="profile-form"
                    onSubmit={handleSubmit}
                >
                    <div className="profile-field">
                        <label>Full Name</label>
                        <input
                            type="text"
                            name="full_name"
                            value={formData.full_name}
                            onChange={handleChange}
                            placeholder="Enter your full name"
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label>Designation</label>
                        <input
                            type="text"
                            name="designation"
                            value={formData.designation}
                            onChange={handleChange}
                            placeholder="Enter your designation"
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label>Employee ID</label>
                        <input
                            type="text"
                            name="employee_id"
                            value={formData.employee_id}
                            onChange={handleChange}
                            placeholder="Enter employee ID"
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label>Email</label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="Enter email address"
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label>Phone Number</label>
                        <input
                            type="tel"
                            name="phone_number"
                            value={formData.phone_number}
                            onChange={handleChange}
                            placeholder="Enter phone number"
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label>Password</label>
                        <input
                            type="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="Minimum 8 characters"
                            minLength={8}
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label>Confirm Password</label>
                        <input
                            type="password"
                            name="confirm_password"
                            value={formData.confirm_password}
                            onChange={handleChange}
                            placeholder="Re-enter your password"
                            minLength={8}
                            required
                        />
                    </div>

                    {message && <p>{message}</p>}
                    {error && <p className="auth-error">{error}</p>}

                    <button
                        className="profile-button"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? "Saving..." : "Create Profile"}
                    </button>
                </form>

            </div>
        </div>
    );
}

export default Profile;
