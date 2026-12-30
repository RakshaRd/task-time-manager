import { useState } from "react";
import API from "../services/api";
import "./EditTask.css";

function EditTask({ task, onTaskUpdated, onCancel }) {
    const [taskName, setTaskName] = useState(task.task_name || "");
    const [comment, setComment] = useState(task.comment || "");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!taskName.trim()) {
            setError("Task name is required.");
            return;
        }

        setLoading(true);

        try {
            const response = await API.put(`/tasks/${task.id}`, {
                task_name: taskName.trim(),
                comment: comment.trim()
            });

            if (response.data.success) {
                alert("Task updated successfully!");
                onTaskUpdated();
            }
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to update task."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="edit-task-container">
            <form onSubmit={handleSubmit} className="edit-task-form">
                <h2>Edit Task</h2>

                <label htmlFor="edit-task-name">Task Name</label>
                <input
                    id="edit-task-name"
                    type="text"
                    value={taskName}
                    onChange={(e) => setTaskName(e.target.value)}
                    placeholder="Enter task name"
                    required
                />

                <label htmlFor="edit-task-comment">Comment</label>
                <textarea
                    id="edit-task-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Enter task comments"
                    rows="4"
                />

                {error && <p className="edit-task-error">{error}</p>}

                <div className="edit-task-buttons">
                    <button type="submit" disabled={loading}>
                        {loading ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        className="edit-cancel-button"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
}

export default EditTask;
