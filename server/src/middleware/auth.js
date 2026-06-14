// Fresher-level auth: client sends the logged-in user id in a header.
// (No JWT/bcrypt — kept simple like the original PHP session version.)
export default function auth(req, res, next) {
  const userId = Number(req.header("x-user-id"));
  if (!userId) {
    return res.status(401).json({ ok: false, message: "Not logged in" });
  }
  req.userId = userId;
  next();
}
