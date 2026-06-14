import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (mode === "login") await login(username, password);
      else await register(username, password);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    }
  };

  return (
    <div className="auth-card">
      <p className="small-title">Welcome</p>
      <h2>{mode === "login" ? "Login" : "Create account"}</h2>
      <p className="help-text">Login to enter TradeSim. (Try demo: agrim / 123)</p>

      <form onSubmit={submit} className="auth-form">
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
        />
        <button type="submit">{mode === "login" ? "Login" : "Register"}</button>
      </form>

      {error && <p className="error-text">{error}</p>}

      <p className="switch-text">
        {mode === "login" ? "New here? " : "Have an account? "}
        <button
          className="link-button"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Create account" : "Login"}
        </button>
      </p>
    </div>
  );
}
