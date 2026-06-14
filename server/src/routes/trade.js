import { Router } from "express";
import pool from "../db.js";
import auth from "../middleware/auth.js";
import { getLiveQuote, normalizeSymbol } from "../services/market.js";

const router = Router();
router.use(auth);

// POST /api/trade/buy  { symbol, qty }
router.post("/buy", async (req, res) => {
  const userId = req.userId;
  const symbol = normalizeSymbol(req.body.symbol);
  const displayName = "NSE:" + symbol;
  const qty = parseInt(req.body.qty, 10);

  if (!symbol || !qty || qty < 1) {
    return res.status(400).json({ ok: false, message: "Enter a valid stock and quantity" });
  }

  const quote = await getLiveQuote(symbol, true);
  if (!quote || !quote.last_price) {
    return res.status(404).json({ ok: false, message: "Stock not found" });
  }
  const price = Number(quote.last_price);
  const totalCost = price * qty;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [users] = await conn.query("SELECT balance FROM users WHERE id = ? FOR UPDATE", [userId]);
    const balance = Number(users[0]?.balance || 0);
    if (totalCost > balance) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: "Not enough balance" });
    }

    await conn.query("UPDATE users SET balance = balance - ? WHERE id = ?", [totalCost, userId]);

    const [holdings] = await conn.query(
      "SELECT * FROM holdings WHERE user_id = ? AND instrument_key = ?",
      [userId, symbol]
    );

    if (holdings.length > 0) {
      const h = holdings[0];
      const newQty = h.quantity + qty;
      const avgPrice = (h.buy_price * h.quantity + price * qty) / newQty;
      await conn.query(
        "UPDATE holdings SET quantity = ?, buy_price = ? WHERE user_id = ? AND instrument_key = ?",
        [newQty, avgPrice, userId, symbol]
      );
    } else {
      await conn.query(
        "INSERT INTO holdings (user_id, stock_name, quantity, buy_price, instrument_key, display_name) VALUES (?, ?, ?, ?, ?, ?)",
        [userId, displayName, qty, price, symbol, displayName]
      );
    }

    await conn.query(
      "INSERT INTO trades (user_id, instrument_key, display_name, side, quantity, price) VALUES (?, ?, ?, 'BUY', ?, ?)",
      [userId, symbol, displayName, qty, price]
    );

    await conn.commit();
    res.json({ ok: true, message: "Stock bought successfully", price });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, message: "Server error" });
  } finally {
    conn.release();
  }
});

// POST /api/trade/sell  { symbol, qty }
router.post("/sell", async (req, res) => {
  const userId = req.userId;
  const symbol = normalizeSymbol(req.body.symbol);
  const displayName = "NSE:" + symbol;
  const qty = parseInt(req.body.qty, 10);

  if (!symbol || !qty || qty < 1) {
    return res.status(400).json({ ok: false, message: "Enter a valid stock and quantity" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [holdings] = await conn.query(
      "SELECT * FROM holdings WHERE user_id = ? AND instrument_key = ? FOR UPDATE",
      [userId, symbol]
    );
    if (holdings.length === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: "Holding not found" });
    }
    const h = holdings[0];
    if (qty > h.quantity) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: "Cannot sell more than your holding quantity" });
    }

    const quote = await getLiveQuote(symbol, true);
    if (!quote || !quote.last_price) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: "Stock not found" });
    }
    const price = Number(quote.last_price);
    const newQty = h.quantity - qty;

    if (newQty > 0) {
      await conn.query(
        "UPDATE holdings SET quantity = ? WHERE user_id = ? AND instrument_key = ?",
        [newQty, userId, symbol]
      );
    } else {
      await conn.query("DELETE FROM holdings WHERE user_id = ? AND instrument_key = ?", [userId, symbol]);
    }

    await conn.query("UPDATE users SET balance = balance + ? WHERE id = ?", [price * qty, userId]);
    await conn.query(
      "INSERT INTO trades (user_id, instrument_key, display_name, side, quantity, price) VALUES (?, ?, ?, 'SELL', ?, ?)",
      [userId, symbol, displayName, qty, price]
    );

    await conn.commit();
    res.json({ ok: true, message: "Sold successfully", price });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, message: "Server error" });
  } finally {
    conn.release();
  }
});

// GET /api/trade/history
router.get("/history", async (req, res) => {
  const [rows] = await pool.query(
    "SELECT instrument_key AS symbol, display_name AS displayName, side, quantity, price, created_at AS createdAt FROM trades WHERE user_id = ? ORDER BY id DESC LIMIT 50",
    [req.userId]
  );
  res.json({ ok: true, rows });
});

export default router;
