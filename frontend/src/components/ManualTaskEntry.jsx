import { useState } from "react";
import API from "../services/api";
import "./ManualTaskEntry.css";

function ManualTaskEntry({ onTaskCreated, onCancel }) {
    const [formData, setFormData] = useState({
        task_name: "",
        start_time: "",
        end_time: "",
        comment: ""
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!formData.task_name.trim()) {
            setError("Task name is required.");
            return;
        }

        if (!formData.start_time || !formData.end_time) {
            setError("Start time and end time are required.");
            return;
        }

        const startDate = new Date(formData.start_time);
        const endDate = new Date(formData.end_time);

        if (endDate <= startDate) {
            setError("End time must be later than start time.");
            return;
        }

        setLoading(true);

        try {
            const response = await API.post("/tasks/manual", {
                task_name: formData.task_name.trim(),
                start_time: formData.start_time,
                end_time: formData.end_time,
                comment: formData.comment
            });

            if (response.data.success) {
                alert("Manual task added successfully!");
                setFormData({
                    task_name: "",
                    start_time: "",
                    end_time: "",
                    comment: ""
                });
                onTaskCreated();
            }
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to add manual task."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="manual-task-container">
            <form onSubmit={handleSubmit} className="manual-task-form">
                <h2>Manual Task Entry</h2>

                <label htmlFor="manual-task-name">Task Name</label>
                <input
                    id="manual-task-name"
                    type="text"
                    name="task_name"
                    placeholder="Enter task name"
                    value={formData.task_name}
                    onChange={handleChange}
                    required
                />

                <div className="manual-time-grid">
                    <div>
                        <label htmlFor="manual-start-time">Start Time</label>
                        <input
                            id="manual-start-time"
                            type="datetime-local"
                            name="start_time"
                            value={formData.start_time}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="manual-end-time">End Time</label>
                        <input
                            id="manual-end-time"
                            type="datetime-local"
                            name="end_time"
                            value={formData.end_time}
                            onChange={handleChange}
                            required
                        />
                    </div>
                </div>

                <label htmlFor="manual-comment">Comment (Optional)</label>
                <textarea
                    id="manual-comment"
                    name="comment"
                    placeholder="Enter task comments"
                    value={formData.comment}
                    onChange={handleChange}
                    rows="3"
                />

                {error && <p className="manual-task-error">{error}</p>}

                <div className="manual-task-buttons">
                    <button type="submit" disabled={loading}>
                        {loading ? "Adding..." : "Add Manual Task"}
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        className="manual-cancel-button"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
}

export default ManualTaskEntry;
