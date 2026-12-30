import { useEffect, useState } from "react";
import API from "../services/api";
import "../App.css";
import CreateTask from "../components/CreateTask";
import ManualTaskEntry from "../components/ManualTaskEntry";
import EditTask from "../components/EditTask";

const STATUS_LABELS = {
    pending: "Pending",
    in_progress: "In Progress",
    paused: "Paused",
    completed: "Completed"
};

const PAGE_TITLES = {
    dashboard: "Dashboard",
    tasks: "My Tasks",
    manual: "Manual Task Entry"
};

function Dashboard({ user, onLogout }) {
    const [activeNav, setActiveNav] = useState("dashboard");
    const [searchQuery, setSearchQuery] = useState("");
    const [showCreateTask, setShowCreateTask] = useState(false);
    const [showManualEntry, setShowManualEntry] = useState(false);
    const [editingTask, setEditingTask] = useState(null);
    const [tasks, setTasks] = useState([]);
    const [summary, setSummary] = useState({
        productive_seconds: 0,
        break_seconds: 0,
        completed_tasks: 0
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [tickSeconds, setTickSeconds] = useState(0);

    const fetchSummary = async () => {
        try {
            const response = await API.get("/tasks/summary");

            if (response.data.success) {
                setSummary(response.data.summary);
            }
        } catch (err) {
            console.error("Unable to load dashboard summary.", err);
        }
    };

    const fetchTasks = async () => {
        try {
            const response = await API.get("/tasks");

            if (response.data.success) {
                setError("");
                setTasks(response.data.tasks);
                setTickSeconds(0);
            }
        } catch (err) {
            setError("Unable to load tasks. Please try again.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const refreshDashboard = () => {
        fetchTasks();
        fetchSummary();
    };

    useEffect(() => {
        let isMounted = true;

        const loadInitialData = async () => {
            try {
                const [tasksRes, summaryRes] = await Promise.all([
                    API.get("/tasks"),
                    API.get("/tasks/summary")
                ]);

                if (!isMounted) return;

                if (tasksRes.data.success) {
                    setTasks(tasksRes.data.tasks);
                    setTickSeconds(0);
                }
                if (summaryRes.data.success) {
                    setSummary(summaryRes.data.summary);
                }
            } catch (err) {
                if (isMounted) {
                    setError("Unable to load tasks. Please try again.");
                }
                console.error(err);
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        loadInitialData();

        return () => {
            isMounted = false;
        };
    }, []);

    const hasActiveTask = tasks.some((task) => task.status === "in_progress");

    useEffect(() => {
        if (!hasActiveTask) {
            return;
        }

        const intervalId = setInterval(() => {
            setTickSeconds((prev) => prev + 1);
        }, 1000);

        return () => {
            clearInterval(intervalId);
        };
    }, [hasActiveTask]);

    const handleTaskCreated = () => {
        setShowCreateTask(false);
        setActiveNav("tasks");
        refreshDashboard();
    };

    const handleManualTaskCreated = () => {
        setShowManualEntry(false);
        setActiveNav("tasks");
        refreshDashboard();
    };

    const handleTaskUpdated = () => {
        setEditingTask(null);
        refreshDashboard();
    };

    const handleEditClick = (task) => {
        setShowCreateTask(false);
        setShowManualEntry(false);
        setEditingTask(task);
    };

    const handleOpenCreateTask = () => {
        setShowManualEntry(false);
        setEditingTask(null);
        setShowCreateTask(true);
    };

    const handleOpenManualEntry = () => {
        setActiveNav("manual");
        setShowCreateTask(false);
        setEditingTask(null);
        setShowManualEntry(true);
    };

    const handleStartTask = async (taskId) => {
        try {
            const response = await API.post(`/tasks/${taskId}/start`);

            if (response.data.success) {
                alert("Task started successfully!");
                refreshDashboard();
            }
        } catch (err) {
            alert(err.response?.data?.message || "Unable to start task.");
        }
    };

    const handlePauseTask = async (taskId) => {
        try {
            const response = await API.post(`/tasks/${taskId}/pause`);

            if (response.data.success) {
                alert("Task paused successfully!");
                refreshDashboard();
            }
        } catch (err) {
            alert(err.response?.data?.message || "Unable to pause task.");
        }
    };

    const handleResumeTask = async (taskId) => {
        try {
            const response = await API.post(`/tasks/${taskId}/resume`);

            if (response.data.success) {
                alert("Task resumed successfully!");
                refreshDashboard();
            }
        } catch (err) {
            alert(err.response?.data?.message || "Unable to resume task.");
        }
    };

    const handleStopTask = async (taskId) => {
        const confirmed = window.confirm(
            "Are you sure you want to stop and complete this task?"
        );
        if (!confirmed) {
            return;
        }

        try {
            const response = await API.post(`/tasks/${taskId}/stop`);

            if (response.data.success) {
                alert("Task completed successfully!");
                refreshDashboard();
            }
        } catch (err) {
            alert(err.response?.data?.message || "Unable to stop task.");
        }
    };

    // Convert seconds into HH:MM:SS
    const formatDuration = (seconds) => {
        const safeSeconds = Math.max(0, Number(seconds) || 0);
        const hours = Math.floor(safeSeconds / 3600);
        const minutes = Math.floor((safeSeconds % 3600) / 60);
        const remainingSeconds = safeSeconds % 60;

        return [
            String(hours).padStart(2, "0"),
            String(minutes).padStart(2, "0"),
            String(remainingSeconds).padStart(2, "0")
        ].join(":");
    };

    // Real-data metrics for summary & visual charts
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const filteredTasks = normalizedQuery
        ? tasks.filter(
              (task) =>
                  task.task_name.toLowerCase().includes(normalizedQuery) ||
                  (task.comment || "").toLowerCase().includes(normalizedQuery)
          )
        : tasks;

    const timedTasks = tasks.filter((task) => task.expected_minutes > 0);
    const withinExpectedCount = timedTasks.filter(
        (task) => Number(task.total_seconds || 0) <= task.expected_minutes * 60
    ).length;
    const expectedRate =
        timedTasks.length > 0
            ? Math.round((withinExpectedCount / timedTasks.length) * 100)
            : 0;

    const totalTrackedToday =
        Number(summary.productive_seconds || 0) +
        Number(summary.break_seconds || 0);
    const productivePct =
        totalTrackedToday > 0
            ? Math.round(
                  (Number(summary.productive_seconds || 0) / totalTrackedToday) *
                      100
              )
            : 0;
    const breakPct = totalTrackedToday > 0 ? 100 - productivePct : 0;

    const statusCounts = {
        pending: tasks.filter((t) => t.status === "pending").length,
        in_progress: tasks.filter((t) => t.status === "in_progress").length,
        paused: tasks.filter((t) => t.status === "paused").length,
        completed: tasks.filter((t) => t.status === "completed").length
    };
    const totalTasksCount = tasks.length || 1;

    const initials = (user.full_name || "U")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

    return (
        <div className="dashboard-layout">
            <aside className="dashboard-sidebar" aria-label="Primary Navigation">
                <div className="sidebar-brand">
                    <span className="brand-mark">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="9" />
                            <polyline points="12 7 12 12 15 14" />
                        </svg>
                    </span>
                    <div>
                        <strong>Task &amp; Time</strong>
                        <small>Time Manager</small>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    <button
                        type="button"
                        className={`sidebar-nav-item ${activeNav === "dashboard" ? "active" : ""}`}
                        onClick={() => {
                            setActiveNav("dashboard");
                            setShowManualEntry(false);
                        }}
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="7" height="9" rx="1" />
                            <rect x="14" y="3" width="7" height="5" rx="1" />
                            <rect x="14" y="12" width="7" height="9" rx="1" />
                            <rect x="3" y="16" width="7" height="5" rx="1" />
                        </svg>
                        <span>Dashboard</span>
                    </button>

                    <button
                        type="button"
                        className={`sidebar-nav-item ${activeNav === "tasks" ? "active" : ""}`}
                        onClick={() => {
                            setActiveNav("tasks");
                            setShowManualEntry(false);
                        }}
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 11l3 3L22 4" />
                            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                        </svg>
                        <span>My Tasks</span>
                    </button>

                    <button
                        type="button"
                        className={`sidebar-nav-item ${activeNav === "manual" ? "active" : ""}`}
                        onClick={handleOpenManualEntry}
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="9" />
                            <line x1="12" y1="8" x2="12" y2="16" />
                            <line x1="8" y1="12" x2="16" y2="12" />
                        </svg>
                        <span>Manual Task Entry</span>
                    </button>
                </nav>

                <div className="sidebar-footer">
                    <button
                        type="button"
                        className="sidebar-logout-button"
                        onClick={onLogout}
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            <div className="dashboard-main">
                <header className="dashboard-topbar">
                    <div className="topbar-title-group">
                        <h1>{PAGE_TITLES[activeNav] || "Dashboard"}</h1>
                        <p>Task &amp; Time Manager</p>
                    </div>

                    <div className="topbar-right-group">
                        <div className="topbar-search">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                type="search"
                                placeholder="Search tasks..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                aria-label="Search tasks"
                            />
                        </div>

                        <div className="employee-chip">
                            <div className="employee-avatar">{initials}</div>
                            <div className="employee-chip-meta">
                                <strong>{user.full_name}</strong>
                                <span>
                                    {user.designation} &middot; {user.employee_id}
                                </span>
                            </div>
                        </div>
                    </div>
                </header>

                {activeNav === "dashboard" && (
                    <>
                        <section className="dashboard-summary" aria-label="Today Summary">
                            <div className="summary-card">
                                <div className="summary-card-top">
                                    <span className="summary-label">Total Productive Time</span>
                                    <span className="summary-icon">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="9" />
                                            <polyline points="12 7 12 12 15 14" />
                                        </svg>
                                    </span>
                                </div>
                                <h2>{formatDuration(summary.productive_seconds)}</h2>
                                <span className="summary-caption">Logged work today (IST)</span>
                            </div>

                            <div className="summary-card">
                                <div className="summary-card-top">
                                    <span className="summary-label">Break Time</span>
                                    <span className="summary-icon icon-green-dark">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
                                            <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
                                        </svg>
                                    </span>
                                </div>
                                <h2>{formatDuration(summary.break_seconds)}</h2>
                                <span className="summary-caption">Gaps between sessions</span>
                            </div>

                            <div className="summary-card">
                                <div className="summary-card-top">
                                    <span className="summary-label">Completed Tasks</span>
                                    <span className="summary-icon">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                                            <polyline points="22 4 12 14.01 9 11.01" />
                                        </svg>
                                    </span>
                                </div>
                                <h2>{summary.completed_tasks}</h2>
                                <span className="summary-caption">
                                    {tasks.length} total tasks in workspace
                                </span>
                            </div>

                            <div className="summary-card">
                                <div className="summary-card-top">
                                    <span className="summary-label">Expected vs Actual</span>
                                    <span className="summary-icon icon-green-dark">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="18" y1="20" x2="18" y2="10" />
                                            <line x1="12" y1="20" x2="12" y2="4" />
                                            <line x1="6" y1="20" x2="6" y2="14" />
                                        </svg>
                                    </span>
                                </div>
                                <h2>
                                    {timedTasks.length > 0
                                        ? `${withinExpectedCount}/${timedTasks.length}`
                                        : "0/0"}
                                </h2>
                                <span className="summary-caption">
                                    {timedTasks.length > 0
                                        ? `${expectedRate}% within expected time`
                                        : "No timed estimates yet"}
                                </span>
                            </div>
                        </section>

                        <section className="analytics-grid" aria-label="Productivity Overview">
                            <div className="analytics-card">
                                <div className="analytics-card-header">
                                    <h3>Today&apos;s Time Distribution</h3>
                                    <span className="analytics-pill">
                                        {productivePct}% Productive
                                    </span>
                                </div>

                                <div className="distribution-bar" role="img" aria-label="Productive vs Break Time">
                                    <div
                                        className="distribution-fill-productive"
                                        style={{ width: `${productivePct}%` }}
                                    />
                                    <div
                                        className="distribution-fill-break"
                                        style={{ width: `${breakPct}%` }}
                                    />
                                </div>

                                <div className="distribution-legend">
                                    <div className="legend-item">
                                        <span className="legend-dot dot-productive" />
                                        <span>
                                            Productive: <strong>{formatDuration(summary.productive_seconds)}</strong> ({productivePct}%)
                                        </span>
                                    </div>
                                    <div className="legend-item">
                                        <span className="legend-dot dot-break" />
                                        <span>
                                            Break: <strong>{formatDuration(summary.break_seconds)}</strong> ({breakPct}%)
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="analytics-card">
                                <div className="analytics-card-header">
                                    <h3>Task Status Breakdown</h3>
                                    <span className="analytics-pill">
                                        {tasks.length} Tasks
                                    </span>
                                </div>

                                <div className="status-bars-list">
                                    {[
                                        { key: "in_progress", label: "In Progress", cls: "bar-active" },
                                        { key: "paused", label: "Paused", cls: "bar-paused" },
                                        { key: "pending", label: "Pending", cls: "bar-pending" },
                                        { key: "completed", label: "Completed", cls: "bar-completed" }
                                    ].map((item) => {
                                        const count = statusCounts[item.key];
                                        const pct = Math.round((count / totalTasksCount) * 100);
                                        return (
                                            <div key={item.key} className="status-bar-row">
                                                <div className="status-bar-meta">
                                                    <span>{item.label}</span>
                                                    <strong>{count}</strong>
                                                </div>
                                                <div className="status-bar-track">
                                                    <div
                                                        className={`status-bar-fill ${item.cls}`}
                                                        style={{ width: `${tasks.length > 0 ? pct : 0}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>
                    </>
                )}

                <section className="task-section">
                    <div className="task-section-header">
                        <div>
                            <h2>My Tasks</h2>
                            <p className="task-section-subtitle">
                                Track active timers, log manual sessions, and manage task details.
                            </p>
                        </div>

                        {!showCreateTask && !showManualEntry && (
                            <div className="task-toolbar-actions">
                                <button
                                    type="button"
                                    className="add-task-button"
                                    onClick={handleOpenCreateTask}
                                >
                                    + Create New Task
                                </button>

                                <button
                                    type="button"
                                    className="manual-entry-button"
                                    onClick={handleOpenManualEntry}
                                >
                                    Manual Task Entry
                                </button>
                            </div>
                        )}
                    </div>

                    {showCreateTask && (
                        <CreateTask
                            onTaskCreated={handleTaskCreated}
                            onCancel={() => setShowCreateTask(false)}
                        />
                    )}

                    {showManualEntry && (
                        <ManualTaskEntry
                            onTaskCreated={handleManualTaskCreated}
                            onCancel={() => {
                                setShowManualEntry(false);
                                setActiveNav("dashboard");
                            }}
                        />
                    )}

                    {editingTask && (
                        <EditTask
                            key={editingTask.id}
                            task={editingTask}
                            onTaskUpdated={handleTaskUpdated}
                            onCancel={() => setEditingTask(null)}
                        />
                    )}

                    {loading && (
                        <div className="status-banner loading-banner">
                            Loading tasks...
                        </div>
                    )}

                    {error && (
                        <div className="status-banner error-banner">
                            <span>{error}</span>
                            <button
                                type="button"
                                className="retry-button"
                                onClick={refreshDashboard}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {!loading && !error && (
                        <div className="table-responsive">
                            <table className="task-table">
                                <thead>
                                    <tr>
                                        <th>Task Name</th>
                                        <th>Status</th>
                                        <th>Total Duration</th>
                                        <th>Comments</th>
                                        <th>Expected vs Actual</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredTasks.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="empty-state-cell">
                                                <div className="empty-state">
                                                    <strong>
                                                        {normalizedQuery
                                                            ? "No matching tasks"
                                                            : "No tasks yet"}
                                                    </strong>
                                                    <p>
                                                        {normalizedQuery
                                                            ? "Try adjusting your search query."
                                                            : "Create a new task or add a manual task entry to start tracking your time."}
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredTasks.map((task) => {
                                            const isWithinExpected =
                                                task.expected_minutes > 0 &&
                                                task.total_seconds <=
                                                    task.expected_minutes * 60;

                                            const displayedTotalSeconds =
                                                task.status === "in_progress"
                                                    ? Number(task.total_seconds || 0) +
                                                      Number(task.active_elapsed_seconds || 0) +
                                                      tickSeconds
                                                    : Number(task.total_seconds || 0);

                                            return (
                                                <tr key={task.id}>
                                                    <td className="task-name-cell">
                                                        {task.task_name}
                                                    </td>

                                                    <td>
                                                        <span className={`status-badge status-${task.status}`}>
                                                            {STATUS_LABELS[task.status] || task.status}
                                                        </span>
                                                    </td>

                                                    <td className="duration-cell">
                                                        {formatDuration(displayedTotalSeconds)}
                                                    </td>

                                                    <td className="comment-cell">
                                                        {task.comment || "—"}
                                                    </td>

                                                    <td>
                                                        {task.expected_minutes === 0 ? (
                                                            <span className="comparison-badge comparison-manual">
                                                                N/A (Manual)
                                                            </span>
                                                        ) : (
                                                            <span
                                                                className={`comparison-badge ${
                                                                    isWithinExpected
                                                                        ? "comparison-within"
                                                                        : "comparison-exceeded"
                                                                }`}
                                                            >
                                                                {isWithinExpected
                                                                    ? "Within Expected Time"
                                                                    : "Exceeded Expected Time"}
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td>
                                                        <div className="action-buttons-group">
                                                            {task.status === "pending" && (
                                                                <button
                                                                    type="button"
                                                                    className="action-btn btn-start"
                                                                    onClick={() => handleStartTask(task.id)}
                                                                >
                                                                    Start
                                                                </button>
                                                            )}

                                                            {task.status === "in_progress" && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="action-btn btn-pause"
                                                                        onClick={() => handlePauseTask(task.id)}
                                                                    >
                                                                        Pause
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="action-btn btn-stop"
                                                                        onClick={() => handleStopTask(task.id)}
                                                                    >
                                                                        Stop
                                                                    </button>
                                                                </>
                                                            )}

                                                            {task.status === "paused" && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="action-btn btn-resume"
                                                                        onClick={() => handleResumeTask(task.id)}
                                                                    >
                                                                        Resume
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="action-btn btn-stop"
                                                                        onClick={() => handleStopTask(task.id)}
                                                                    >
                                                                        Stop
                                                                    </button>
                                                                </>
                                                            )}

                                                            <button
                                                                type="button"
                                                                className="action-btn btn-edit"
                                                                onClick={() => handleEditClick(task)}
                                                            >
                                                                Edit
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

export default Dashboard;
