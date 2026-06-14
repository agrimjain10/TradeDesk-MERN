import { Router } from "express";
import pool from "../db.js";
import admin from "../middleware/admin.js";

const router = Router();
router.use(admin);

// GET /api/admin/stats -> headline numbers for the admin overview
router.get("/stats", async (req, res) => {
  const [[users]] = await pool.query("SELECT COUNT(*) AS n FROM users");
  const [[trades]] = await pool.query("SELECT COUNT(*) AS n FROM trades");
  const [[holdings]] = await pool.query("SELECT COUNT(*) AS n FROM holdings");
  const [[volume]] = await pool.query("SELECT COALESCE(SUM(quantity * price),0) AS v FROM trades");
  const [[cash]] = await pool.query("SELECT COALESCE(SUM(balance),0) AS v FROM users");
  res.json({
    ok: true,
    users: users.n,
    trades: trades.n,
    openHoldings: holdings.n,
    tradedValue: Number(volume.v),
    cashInSystem: Number(cash.v),
  });
});

// GET /api/admin/users -> all users with position count
router.get("/users", async (req, res) => {
  const [rows] = await pool.query(`
    SELECT u.id, u.username, u.balance, u.is_admin AS isAdmin,
           (SELECT COUNT(*) FROM holdings h WHERE h.user_id = u.id) AS positions,
           (SELECT COUNT(*) FROM trades t WHERE t.user_id = u.id) AS trades
    FROM users u ORDER BY u.id ASC`);
  res.json({ ok: true, rows });
});

// PUT /api/admin/users/:id/balance  { balance }
router.put("/users/:id/balance", async (req, res) => {
  const id = Number(req.params.id);
  const balance = Number(req.body.balance);
  if (!id || isNaN(balance) || balance < 0) {
    return res.status(400).json({ ok: false, message: "Enter a valid balance" });
  }
  await pool.query("UPDATE users SET balance = ? WHERE id = ?", [balance, id]);
  res.json({ ok: true, message: "Balance updated" });
});

// POST /api/admin/users/:id/admin  { isAdmin: 0|1 }  -> grant/revoke admin
router.post("/users/:id/admin", async (req, res) => {
  const id = Number(req.params.id);
  const isAdmin = req.body.isAdmin ? 1 : 0;
  await pool.query("UPDATE users SET is_admin = ? WHERE id = ?", [isAdmin, id]);
  res.json({ ok: true, message: isAdmin ? "Granted admin" : "Revoked admin" });
});

// GET /api/admin/trades -> recent trades across all users
router.get("/trades", async (req, res) => {
  const [rows] = await pool.query(`
    SELECT t.id, u.username, t.instrument_key AS symbol, t.side,
           t.quantity, t.price, (t.quantity * t.price) AS value, t.created_at AS createdAt
    FROM trades t JOIN users u ON u.id = t.user_id
    ORDER BY t.id DESC LIMIT 100`);
  res.json({ ok: true, rows });
});

// GET /api/admin/leaderboard -> rank users by net worth (cash + invested at buy price)
router.get("/leaderboard", async (req, res) => {
  const [rows] = await pool.query(`
    SELECT u.id, u.username, u.balance,
           COALESCE((SELECT SUM(h.quantity * h.buy_price) FROM holdings h WHERE h.user_id = u.id),0) AS invested,
           (u.balance + COALESCE((SELECT SUM(h.quantity * h.buy_price) FROM holdings h WHERE h.user_id = u.id),0)) AS netWorth,
           (SELECT COUNT(*) FROM trades t WHERE t.user_id = u.id) AS trades
    FROM users u
    ORDER BY netWorth DESC
    LIMIT 20`);
  res.json({ ok: true, rows: rows.map((r) => ({ ...r, netWorth: Number(r.netWorth), invested: Number(r.invested), balance: Number(r.balance) })) });
});

export default router;
