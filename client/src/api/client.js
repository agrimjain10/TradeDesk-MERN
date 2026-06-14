import axios from "axios";

const api = axios.create({ baseURL: "/api" });

// Attach logged-in user id (stored after login) to every request.
api.interceptors.request.use((config) => {
  const raw = localStorage.getItem("tradesim_user");
  if (raw) {
    const user = JSON.parse(raw);
    if (user?.id) config.headers["x-user-id"] = user.id;
  }
  return config;
});

export default api;
