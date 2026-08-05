import jwt from "jsonwebtoken";

export default function auth(req, res, next) {
  const token = req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !process.env.JWT_SECRET) {
    return res.status(401).json({ ok: false, message: "Not logged in" });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = Number(payload.sub);
    req.isAdmin = Boolean(payload.isAdmin);
    if (!req.userId) throw new Error("Invalid token");
    next();
  } catch {
    return res.status(401).json({ ok: false, message: "Session expired. Please log in again." });
  }
}
