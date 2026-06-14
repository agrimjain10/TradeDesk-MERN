import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";

const money = (n) => "₹ " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function WatchlistPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get("/portfolio/watchlist")
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const remove = async (symbol) => {
    await api.post("/portfolio/watchlist", { symbol });
    load();
  };

  if (loading) return <p className="muted">Loading watchlist…</p>;
  if (!data) return <p className="error-text">Could not load watchlist.</p>;

  return (
    <div>
      <h2 className="page-title">Watchlist</h2>
      <div className="stat-grid">
        <div className="stat-card"><span>Tracked</span><strong>{data.stats.tracked}</strong></div>
        <div className="stat-card"><span>Up</span><strong className="profit">{data.stats.positive}</strong></div>
        <div className="stat-card"><span>Down</span><strong className="loss">{data.stats.negative}</strong></div>
      </div>

      {data.rows.length === 0 ? (
        <div className="empty-state">Watchlist is empty. Open any stock and add it to track here.</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr><th>Symbol</th><th>Price</th><th>Change</th><th></th></tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.symbol}>
                <td><Link to={`/stock/${r.symbol}`}>{r.symbol}</Link></td>
                <td>{money(r.price)}</td>
                <td className={r.changePct >= 0 ? "profit" : "loss"}>
                  {r.changePct >= 0 ? "+" : ""}{r.changePct.toFixed(2)}%
                </td>
                <td><button className="link-button" onClick={() => remove(r.symbol)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
