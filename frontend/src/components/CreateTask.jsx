
import { useState } from "react";
import API from "../services/api";
import "../App.css";

function CreateTask({ onTaskCreated, onCancel }) {
    const [formData, setFormData] = useState({
        task_name: "",
        comment: "",
        expected_minutes: ""
    });

    const [loading, setLoading] = useState(false);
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
        setError("");
        setLoading(true);

        try {
            const response = await API.post("/tasks", {
                ...formData,
                expected_minutes: Number(formData.expected_minutes)
            });

            if (response.data.success) {
                alert("Task created successfully!");

                setFormData({
                    task_name: "",
                    comment: "",
                    expected_minutes: ""
                });

                onTaskCreated();
            }

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to create task."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="create-task-container">

            <form onSubmit={handleSubmit} className="create-task-form">

                <h2>Create New Task</h2>

                <label>Task Name</label>

                <input
                    type="text"
                    name="task_name"
                    placeholder="Enter task name"
                    value={formData.task_name}
                    onChange={handleChange}
                    required
                />

                <label>Comment</label>

                <textarea
                    name="comment"
                    placeholder="Enter task comments"
                    value={formData.comment}
                    onChange={handleChange}
                    rows="4"
                />

                <label>Expected Completion Time (Minutes)</label>

                <input
                    type="number"
                    name="expected_minutes"
                    placeholder="Example: 60"
                    min="1"
                    value={formData.expected_minutes}
                    onChange={handleChange}
                    required
                />

                {error && (
                    <p className="task-error">{error}</p>
                )}

                <div className="task-form-buttons">

                    <button type="submit" disabled={loading}>
                        {loading ? "Creating..." : "Create Task"}
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        className="cancel-button"
                    >
                        Cancel
                    </button>

                </div>

            </form>

        </div>
    );
}

export default CreateTask;
