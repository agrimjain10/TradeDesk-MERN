import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import SearchBox from "./SearchBox.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <nav className="navbar">
      <Link to="/" className="brand">TradeSim</Link>
      <div className="nav-links">
        <Link to="/">Dashboard</Link>
        <Link to="/holdings">Holdings</Link>
        <Link to="/watchlist">Watchlist</Link>
        {user?.isAdmin ? <Link to="/admin">Admin</Link> : null}
      </div>
      <SearchBox />
      <div className="nav-user">
        <span>{user?.username}</span>
        <button onClick={() => { logout(); navigate("/login"); }}>Logout</button>
      </div>
    </nav>
  );
}
