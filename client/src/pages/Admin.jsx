import { useEffect, useState } from "react";
import api from "../api/client.js";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Stats() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get("/admin/stats").then((r) => setS(r.data)).catch(() => {}); }, []);
  if (!s) return <p className="muted">Loading stats…</p>;
  return (
    <div className="stat-grid">
      <div className="stat-card"><span>Total users</span><strong className="num">{s.users}</strong></div>
      <div className="stat-card"><span>Total trades</span><strong className="num">{s.trades}</strong></div>
      <div className="stat-card"><span>Open positions</span><strong className="num">{s.openHoldings}</strong></div>
      <div className="stat-card"><span>Traded value</span><strong className="num">{money(s.tradedValue)}</strong></div>
      <div className="stat-card"><span>Cash in system</span><strong className="num">{money(s.cashInSystem)}</strong></div>
    </div>
  );
}

function Users() {
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState({});
  const load = () => api.get("/admin/users").then((r) => setRows(r.data.rows)).catch(() => {});
  useEffect(() => { load(); }, []);

  const saveBalance = async (id) => {
    const v = edit[id];
    if (v === undefined || v === "") return;
    await api.put(`/admin/users/${id}/balance`, { balance: Number(v) });
    setEdit((e) => ({ ...e, [id]: undefined }));
    load();
  };
  const toggleAdmin = async (u) => {
    await api.post(`/admin/users/${u.id}/admin`, { isAdmin: u.isAdmin ? 0 : 1 });
    load();
  };

  return (
    <table className="data-table">
      <thead><tr><th>ID</th><th>User</th><th>Balance</th><th>Positions</th><th>Trades</th><th>Role</th><th>Actions</th></tr></thead>
      <tbody>
        {rows.map((u) => (
          <tr key={u.id}>
            <td className="num">{u.id}</td>
            <td>{u.username}</td>
            <td>
              <input
                className="mini-input num"
                value={edit[u.id] ?? Number(u.balance)}
                onChange={(e) => setEdit((s) => ({ ...s, [u.id]: e.target.value }))}
              />
            </td>
            <td className="num">{u.positions}</td>
            <td className="num">{u.trades}</td>
            <td>{u.isAdmin ? <span className="badge admin">admin</span> : <span className="badge">user</span>}</td>
            <td>
              <button className="link-button" onClick={() => saveBalance(u.id)}>Save</button>
              {" · "}
              <button className="link-button" onClick={() => toggleAdmin(u)}>{u.isAdmin ? "Revoke" : "Make admin"}</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Leaderboard() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get("/admin/leaderboard").then((r) => setRows(r.data.rows)).catch(() => {}); }, []);
  return (
    <table className="data-table">
      <thead><tr><th>Rank</th><th>User</th><th>Cash</th><th>Invested</th><th>Net worth</th><th>Trades</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.id}>
            <td className="num">{i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
            <td>{r.username}</td>
            <td className="num">{money(r.balance)}</td>
            <td className="num">{money(r.invested)}</td>
            <td className="num"><strong>{money(r.netWorth)}</strong></td>
            <td className="num">{r.trades}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Trades() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get("/admin/trades").then((r) => setRows(r.data.rows)).catch(() => {}); }, []);
  return (
    <table className="data-table">
      <thead><tr><th>User</th><th>Stock</th><th>Side</th><th>Qty</th><th>Price</th><th>Value</th><th>When</th></tr></thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id}>
            <td>{t.username}</td>
            <td>{t.symbol}</td>
            <td><span className={`badge ${t.side === "BUY" ? "buy" : "sell"}`}>{t.side}</span></td>
            <td className="num">{t.quantity}</td>
            <td className="num">{money(t.price)}</td>
            <td className="num">{money(t.value)}</td>
            <td className="muted">{new Date(t.createdAt).toLocaleString("en-IN")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Admin() {
  const [tab, setTab] = useState("overview");
  const tabs = [
    ["overview", "Overview"],
    ["users", "Users"],
    ["leaderboard", "Leaderboard"],
    ["trades", "All Trades"],
  ];
  return (
    <div>
      <h2 className="page-title">Admin Panel</h2>
      <div className="tab-bar">
        {tabs.map(([k, label]) => (
          <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === "overview" && <Stats />}
      {tab === "users" && <Users />}
      {tab === "leaderboard" && <Leaderboard />}
      {tab === "trades" && <Trades />}
    </div>
  );
}
