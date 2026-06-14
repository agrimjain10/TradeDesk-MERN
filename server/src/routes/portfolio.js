import { Router } from "express";
import pool from "../db.js";
import auth from "../middleware/auth.js";
import { getLiveQuote, summarizeQuote, normalizeSymbol } from "../services/market.js";

const router = Router();
router.use(auth);

// GET /api/portfolio/holdings
router.get("/holdings", async (req, res) => {
  const userId = req.userId;
  const [holdings] = await pool.query(
    "SELECT * FROM holdings WHERE user_id = ? ORDER BY id DESC",
    [userId]
  );

  let invested = 0;
  let current = 0;
  let winning = 0;
  let losing = 0;
  const rows = [];

  for (const h of holdings) {
    const quote = await getLiveQuote(h.instrument_key, true);
    const livePrice = quote?.last_price > 0 ? Number(quote.last_price) : Number(h.buy_price);
    const holdingValue = h.quantity * livePrice;
    const profitValue = (livePrice - h.buy_price) * h.quantity;
    const profitPercent = h.buy_price > 0 ? ((livePrice - h.buy_price) / h.buy_price) * 100 : 0;

    if (profitValue >= 0) winning++;
    else losing++;

    invested += h.quantity * Number(h.buy_price);
    current += holdingValue;

    rows.push({
      symbol: String(h.display_name || h.stock_name).replace(/NSE:|BSE:/g, ""),
      displayName: h.display_name,
      quantity: h.quantity,
      buyPrice: Number(h.buy_price),
      currentPrice: livePrice,
      profitValue,
      profitPercent,
      holdingValue,
    });
  }

  const profit = current - invested;
  res.json({
    ok: true,
    summary: { invested, current, profit, return: invested > 0 ? (profit / invested) * 100 : 0 },
    breadth: { openPositions: rows.length, winning, losing },
    rows,
  });
});

// GET /api/portfolio/dashboard
router.get("/dashboard", async (req, res) => {
  const userId = req.userId;
  const [users] = await pool.query("SELECT balance FROM users WHERE id = ?", [userId]);
  const [holdings] = await pool.query(
    "SELECT quantity, buy_price, instrument_key FROM holdings WHERE user_id = ?",
    [userId]
  );

  let invested = 0;
  let liveValue = 0;
  for (const h of holdings) {
    const quote = await getLiveQuote(h.instrument_key, true);
    const livePrice = quote?.last_price > 0 ? Number(quote.last_price) : Number(h.buy_price);
    invested += h.quantity * Number(h.buy_price);
    liveValue += h.quantity * livePrice;
  }
  const pnl = liveValue - invested;

  const [wl] = await pool.query("SELECT COUNT(*) AS total FROM watchlist WHERE user_id = ?", [userId]);

  res.json({
    ok: true,
    balance: Number(users[0]?.balance || 0),
    portfolioValue: liveValue,
    portfolioPnL: pnl,
    portfolioReturn: invested > 0 ? (pnl / invested) * 100 : 0,
    watchlistCount: wl[0].total,
  });
});

// GET /api/portfolio/watchlist
router.get("/watchlist", async (req, res) => {
  const userId = req.userId;
  const [list] = await pool.query(
    "SELECT symbol, display_name AS displayName FROM watchlist WHERE user_id = ? ORDER BY id DESC",
    [userId]
  );

  const rows = [];
  let positive = 0;
  for (const item of list) {
    const quote = await getLiveQuote(item.symbol, true);
    const s = summarizeQuote(quote, item.symbol);
    if (s.changePercent >= 0) positive++;
    rows.push({
      symbol: item.symbol,
      displayName: item.displayName,
      price: s.lastPrice,
      changePct: s.changePercent,
    });
  }

  res.json({
    ok: true,
    stats: { tracked: rows.length, positive, negative: rows.length - positive },
    rows,
  });
});

// POST /api/portfolio/watchlist  { symbol }  -> toggle
router.post("/watchlist", async (req, res) => {
  const userId = req.userId;
  const symbol = normalizeSymbol(req.body.symbol);
  if (!symbol) return res.status(400).json({ ok: false, message: "Invalid symbol" });
  const displayName = req.body.displayName || "NSE:" + symbol;

  const [exists] = await pool.query(
    "SELECT id FROM watchlist WHERE user_id = ? AND symbol = ?",
    [userId, symbol]
  );
  if (exists.length > 0) {
    await pool.query("DELETE FROM watchlist WHERE user_id = ? AND symbol = ?", [userId, symbol]);
    res.json({ ok: true, message: symbol + " removed from watchlist", inWatchlist: false });
  } else {
    await pool.query(
      "INSERT INTO watchlist (user_id, symbol, display_name) VALUES (?, ?, ?)",
      [userId, symbol, displayName]
    );
    res.json({ ok: true, message: symbol + " added to watchlist", inWatchlist: true });
  }
});

export default router;
