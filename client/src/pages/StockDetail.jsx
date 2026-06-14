import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import api from "../api/client.js";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFmt = (n) => Number(n || 0).toLocaleString("en-IN");

function DepthPanel({ depth, source }) {
  if (!depth) return null;
  const total = depth.totalBuy + depth.totalSell || 1;
  const buyPct = Math.round((depth.totalBuy / total) * 100);
  const sellPct = 100 - buyPct;
  return (
    <div className="card depth-card">
      <div className="depth-head">
        <h3>Market Depth</h3>
        <span className="depth-src">{source === "upstox" ? "Live order book" : "Simulated book"}</span>
      </div>
      <div className="pressure-bar">
        <div className="pb-buy" style={{ width: buyPct + "%" }}>{buyPct}% buyers</div>
        <div className="pb-sell" style={{ width: sellPct + "%" }}>{sellPct}% sellers</div>
      </div>
      <div className="depth-cols">
        <div className="depth-col">
          <div className="depth-col-head"><span>Bid</span><span>Qty</span></div>
          {depth.buy.map((b, i) => (
            <div className="depth-row buy" key={i}>
              <span className="num">{money(b.price)}</span>
              <span className="num">{qtyFmt(b.qty)}</span>
            </div>
          ))}
          <div className="depth-total">Total <strong className="num">{qtyFmt(depth.totalBuy)}</strong></div>
        </div>
        <div className="depth-col">
          <div className="depth-col-head"><span>Ask</span><span>Qty</span></div>
          {depth.sell.map((s, i) => (
            <div className="depth-row sell" key={i}>
              <span className="num">{money(s.price)}</span>
              <span className="num">{qtyFmt(s.qty)}</span>
            </div>
          ))}
          <div className="depth-total">Total <strong className="num">{qtyFmt(depth.totalSell)}</strong></div>
        </div>
      </div>
    </div>
  );
}

export default function StockDetail() {
  const { symbol } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");
  const [inWatchlist, setInWatchlist] = useState(false);

  const load = () => {
    setLoading(true);
    api.get(`/market/quote/${encodeURIComponent(symbol)}`)
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };
  useEffect(load, [symbol]);

  // auto-refresh price every 10s (live feel)
  useEffect(() => {
    const t = setInterval(() => {
      api.get(`/market/quote/${encodeURIComponent(symbol)}`).then((res) => setData(res.data)).catch(() => {});
    }, 10000);
    return () => clearInterval(t);
  }, [symbol]);

  const trade = async (side) => {
    setMsg("");
    try {
      const { data: res } = await api.post(`/trade/${side}`, { symbol, qty: Number(qty) });
      setMsg(res.message); load();
    } catch (err) {
      setMsg(err.response?.data?.message || "Trade failed");
    }
  };

  const toggleWatch = async () => {
    const { data: res } = await api.post("/portfolio/watchlist", { symbol });
    setInWatchlist(res.inWatchlist); setMsg(res.message);
  };

  if (loading && !data) return <p className="muted">Loading {symbol}…</p>;
  if (!data || !data.ok) return <div className="empty-state">Live data unavailable for {symbol}. Try another symbol.</div>;

  const { quote, chart, tradeSignal, depth, depthSource } = data;
  const up = quote.changePercent >= 0;
  const chartData = (chart.labels || []).map((label, i) => ({ label, price: chart.prices[i] }));
  const lineColor = up ? "#1a6b4a" : "#a63a2e";

  return (
    <div>
      <div className="stock-head">
        <div>
          <h2>{quote.symbol}</h2>
          <p className="muted">{quote.name}</p>
        </div>
        <div className="stock-price">
          <strong className="num">{money(quote.lastPrice)}</strong>
          <span className={`num ${up ? "profit" : "loss"}`}>{up ? "+" : ""}{quote.changePercent.toFixed(2)}%</span>
        </div>
      </div>

      <div className="card">
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={lineColor} stopOpacity={0.18} />
                <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" minTickGap={44} tick={{ fontSize: 11, fill: "#7a7163" }} stroke="#e2dac9" />
            <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11, fill: "#7a7163" }} width={62} stroke="#e2dac9" />
            <Tooltip formatter={(v) => money(v)} contentStyle={{ borderRadius: 10, border: "1px solid #e2dac9", fontFamily: "JetBrains Mono" }} />
            <Area type="monotone" dataKey="price" stroke={lineColor} strokeWidth={2} fill="url(#fill)" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="ohlc-row">
        <span>Open <b>{money(quote.open)}</b></span>
        <span>High <b>{money(quote.high)}</b></span>
        <span>Low <b>{money(quote.low)}</b></span>
        <span>Prev <b>{money(quote.close)}</b></span>
        <span>Vol <b>{qtyFmt(quote.volume)}</b></span>
      </div>

      <div className="stock-grid">
        <DepthPanel depth={depth} source={depthSource} />

        <div>
          <div className={`signal-box ${tradeSignal.tone}`}>
            <strong>{tradeSignal.title}</strong>
            <p>{tradeSignal.text}</p>
          </div>

          <div className="trade-box">
            <label className="qty-label">Qty</label>
            <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} />
            <button className="buy" onClick={() => trade("buy")}>Buy</button>
            <button className="sell" onClick={() => trade("sell")}>Sell</button>
            <button onClick={toggleWatch}>{inWatchlist ? "★ Watching" : "☆ Watchlist"}</button>
          </div>
          {msg && <p className="info-text">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
