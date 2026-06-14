import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";

const money = (n) => "₹ " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Holdings() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/portfolio/holdings")
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="muted">Loading holdings…</p>;
  if (!data) return <p className="error-text">Could not load holdings.</p>;

  return (
    <div>
      <h2 className="page-title">Holdings</h2>
      <div className="stat-grid">
        <div className="stat-card"><span>Invested</span><strong>{money(data.summary.invested)}</strong></div>
        <div className="stat-card"><span>Current value</span><strong>{money(data.summary.current)}</strong></div>
        <div className="stat-card">
          <span>Total P&amp;L</span>
          <strong className={data.summary.profit >= 0 ? "profit" : "loss"}>
            {data.summary.profit >= 0 ? "+" : ""}{money(data.summary.profit)}
          </strong>
        </div>
        <div className="stat-card"><span>Open positions</span><strong>{data.breadth.openPositions}</strong></div>
      </div>

      {data.rows.length === 0 ? (
        <div className="empty-state">No holdings yet. Search a stock above and buy to get started.</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Stock</th><th>Qty</th><th>Avg buy</th><th>LTP</th><th>P&amp;L</th><th>Value</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.symbol}>
                <td><Link to={`/stock/${r.symbol}`}>{r.symbol}</Link></td>
                <td>{r.quantity}</td>
                <td>{money(r.buyPrice)}</td>
                <td>{money(r.currentPrice)}</td>
                <td className={r.profitValue >= 0 ? "profit" : "loss"}>
                  {r.profitValue >= 0 ? "+" : ""}{money(r.profitValue)} ({r.profitPercent.toFixed(2)}%)
                </td>
                <td>{money(r.holdingValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
