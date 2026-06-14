import pool from "../db.js";

// Allows the request only if the user (from x-user-id) has is_admin = 1.
export default async function admin(req, res, next) {
  const userId = Number(req.header("x-user-id"));
  if (!userId) return res.status(401).json({ ok: false, message: "Not logged in" });
  try {
    const [rows] = await pool.query("SELECT is_admin FROM users WHERE id = ?", [userId]);
    if (!rows.length || !rows[0].is_admin) {
      return res.status(403).json({ ok: false, message: "Admin access only" });
    }
    req.userId = userId;
    next();
  } catch {
    res.status(500).json({ ok: false, message: "Server error" });
  }
}
