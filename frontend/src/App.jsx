import { useEffect, useState } from "react";
import API from "./services/api";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

const EXISTING_USER_KEY = "task_time_manager_has_account";

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLogin, setShowLogin] = useState(
    () => localStorage.getItem(EXISTING_USER_KEY) === "true"
  );

  useEffect(() => {
    const checkUserSession = async () => {
      try {
        const response = await API.get("/users/me");

        if (response.data.success) {
          localStorage.setItem(EXISTING_USER_KEY, "true");
          setUser(response.data.user);
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkUserSession();
  }, []);

  const handleLogin = (loggedInUser) => {
    localStorage.setItem(EXISTING_USER_KEY, "true");
    setUser(loggedInUser);
  };

  const handleProfileCreated = async () => {
    try {
      const response = await API.get("/users/me");
      if (response.data.success) {
        localStorage.setItem(EXISTING_USER_KEY, "true");
        setUser(response.data.user);
      }
    } catch (err) {
      console.error("Failed to load created profile session:", err);
    }
  };

  const handleLogout = async () => {
    try {
      await API.post("/users/logout");
    } catch (err) {
      console.error("Logout request error:", err);
    } finally {
      localStorage.setItem(EXISTING_USER_KEY, "true");
      setUser(null);
      setShowLogin(true);
    }
  };

  if (loading) {
    return (
      <div className="app-loading">
        <p>Loading Task &amp; Time Manager...</p>
      </div>
    );
  }

  if (user) {
    return <Dashboard user={user} onLogout={handleLogout} />;
  }

  if (showLogin) {
    return (
      <Login
        onLogin={handleLogin}
        onSwitchToProfile={() => setShowLogin(false)}
      />
    );
  }

  return (
    <div>
      <Profile onProfileCreated={handleProfileCreated} />

      <div className="auth-switch-bar">
        <p>Already have an employee profile?</p>
        <button
          type="button"
          className="auth-switch-button"
          onClick={() => setShowLogin(true)}
        >
          Login with Employee ID
        </button>
      </div>
    </div>
  );
}

export default App;
