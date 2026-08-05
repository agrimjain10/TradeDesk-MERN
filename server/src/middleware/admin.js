import auth from "./auth.js";

export default async function admin(req, res, next) {
  auth(req, res, () => {
    if (!req.isAdmin) return res.status(403).json({ ok: false, message: "Admin access only" });
    next();
  });
}
