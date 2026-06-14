import { Router } from "express";
import pool from "../db.js";

const router = Router();

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "").trim();
  if (!username || !password) {
    return res.status(400).json({ ok: false, message: "Username and password required" });
  }
  try {
    const [exists] = await pool.query("SELECT id FROM users WHERE username = ?", [username]);
    if (exists.length > 0) {
      return res.status(409).json({ ok: false, message: "Username already taken" });
    }
    const [result] = await pool.query(
      "INSERT INTO users (username, password, balance) VALUES (?, ?, 100000.00)",
      [username, password]
    );
    res.json({ ok: true, user: { id: result.insertId, username, balance: 100000 } });
  } catch (err) {
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "").trim();
  try {
    const [rows] = await pool.query(
      "SELECT id, username, balance, is_admin AS isAdmin FROM users WHERE username = ? AND password = ?",
      [username, password]
    );
    if (rows.length === 0) {
      return res.status(401).json({ ok: false, message: "Invalid login" });
    }
    res.json({ ok: true, user: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

export default router;
