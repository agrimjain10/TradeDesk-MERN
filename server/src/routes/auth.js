import { Router } from "express";
import pool from "../db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const router = Router();

function sessionFor(user) {
  return jwt.sign(
    { sub: user.id, isAdmin: Boolean(user.isAdmin) },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "").trim();
  if (!/^[a-zA-Z0-9_-]{3,50}$/.test(username) || password.length < 8) {
    return res.status(400).json({ ok: false, message: "Use a 3-50 character username and a password of at least 8 characters" });
  }
  try {
    const [exists] = await pool.query("SELECT id FROM users WHERE username = ?", [username]);
    if (exists.length > 0) {
      return res.status(409).json({ ok: false, message: "Username already taken" });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      "INSERT INTO users (username, password, balance) VALUES (?, ?, 100000.00)",
      [username, passwordHash]
    );
    const user = { id: result.insertId, username, balance: 100000, isAdmin: false };
    res.json({ ok: true, user, token: sessionFor(user) });
  } catch (err) {
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "").trim();
  try {
    const [rows] = await pool.query("SELECT id, username, password, balance, is_admin AS isAdmin FROM users WHERE username = ?", [username]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ ok: false, message: "Invalid login" });
    }
    delete user.password;
    res.json({ ok: true, user, token: sessionFor(user) });
  } catch (err) {
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

export default router;
