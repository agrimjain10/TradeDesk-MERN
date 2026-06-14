import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n) => (n >= 0 ? "+" : "") + Number(n || 0).toFixed(2) + "%";

function MoverList({ title, tag, rows }) {
  return (
    <div className="mover-card">
      <div className="mover-head">
        <h3>{title}</h3>
        <span className={`mover-tag ${tag}`}>{tag === "up" ? "▲" : tag === "down" ? "▼" : "⇄"}</span>
      </div>
      <ul className="mover-list">
        {rows.length === 0 && <li className="mover-empty">Market data loading…</li>}
        {rows.map((r) => (
          <li key={r.symbol}>
            <Link to={`/stock/${r.symbol}`} className="mv-sym">{r.symbol}</Link>
            <span className="mv-price num">{money(r.price)}</span>
            <span className={`mv-chg num ${r.changePct >= 0 ? "profit" : "loss"}`}>{pct(r.changePct)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [pf, setPf] = useState(null);
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get("/portfolio/dashboard").then((r) => r.data).catch(() => null),
      api.get("/market/board").then((r) => r.data).catch(() => null),
    ]).then(([p, b]) => {
      if (!alive) return;
      setPf(p); setBoard(b); setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  return (
    <div>
      {/* Market indices strip */}
      <div className="index-strip">
        {board?.indices?.length ? board.indices.map((idx) => (
          <div className="index-chip" key={idx.label}>
            <span className="ix-label">{idx.label}</span>
            <span className="ix-val num">{Number(idx.last).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
            <span className={`ix-chg num ${idx.changePct >= 0 ? "profit" : "loss"}`}>{pct(idx.changePct)}</span>
          </div>
        )) : <div className="index-chip muted">Loading market indices…</div>}
        {board && (
          <span className={`live-dot ${board.realtime ? "real" : "delayed"}`}>
            {board.realtime ? "● LIVE" : "● LIVE (NSE)"}
          </span>
        )}
      </div>

      {/* Hero + portfolio snapshot */}
      <div className="hero-panel">
        <p className="small-title">Your trading desk</p>
        <h2>Welcome back, {user?.username || "trader"}</h2>
        <p className="help-text">Real NSE prices, live search, paper trades — track your portfolio with zero risk.</p>
        {pf && (
          <div className="hero-snapshot">
            <div><span>Balance</span><strong className="num">{money(pf.balance)}</strong></div>
            <div><span>Portfolio</span><strong className="num">{money(pf.portfolioValue)}</strong></div>
            <div><span>P&amp;L</span><strong className={`num ${pf.portfolioPnL >= 0 ? "profit" : "loss"}`}>{pf.portfolioPnL >= 0 ? "+" : ""}{money(pf.portfolioPnL)}</strong></div>
            <div><span>Return</span><strong className={`num ${pf.portfolioReturn >= 0 ? "profit" : "loss"}`}>{pct(pf.portfolioReturn)}</strong></div>
          </div>
        )}
      </div>

      {/* Movers */}
      <div className="movers-grid">
        <MoverList title="Top Gainers" tag="up" rows={board?.gainers || []} />
        <MoverList title="Top Losers" tag="down" rows={board?.losers || []} />
        <MoverList title="Most Active" tag="active" rows={board?.mostActive || []} />
      </div>

      {loading && <p className="muted" style={{ marginTop: 16 }}>Fetching live market data…</p>}
    </div>
  );
}
