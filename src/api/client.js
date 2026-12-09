/**
 * FarmLink API client.
 * All commodity price data now comes from the Express + MongoDB backend.
 * Set VITE_API_URL to point at a remote API; by default the Vite dev server
 * proxies /api to http://127.0.0.1:5000.
 */
import { authToken } from "../auth/session";

const BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const token = authToken();

  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body?.error || "";
    } catch {
      detail = "";
    }
    throw new Error(detail || `API ${response.status} on ${path}`);
  }

  return response.json();
}

export const api = {
  dashboardSummary: () => request("/api/dashboard/summary"),
  dashboardAverages: () => request("/api/dashboard/averages"),
  basketTotals: () => request("/api/dashboard/basket-totals"),
  dailyPrices: ({ commodity, from, to, source } = {}) => {
    const params = new URLSearchParams();
    if (commodity) params.set("commodity", commodity);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (source) params.set("source", source);
    const query = params.toString();
    return request(`/api/prices/daily${query ? `?${query}` : ""}`);
  },
  latestPrices: (date) =>
    request(`/api/prices/latest${date ? `?date=${encodeURIComponent(date)}` : ""}`),
  commodities: () => request("/api/commodities"),
  sources: () => request("/api/sources"),
  meta: () => request("/api/meta"),

  // Accounts
  login: ({ email, password, role }) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, role }),
    }),
  register: ({ name, email, password, role, phone, address }) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role, phone, address }),
    }),
  googleLogin: ({ credential, role }) =>
    request("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential, role }),
    }),
  me: () => request("/api/auth/me"),

  // Farmer crops
  listCrops: () => request("/api/crops"),
  createCrop: (crop) =>
    request("/api/crops", { method: "POST", body: JSON.stringify(crop) }),
  updateCrop: (id, crop) =>
    request(`/api/crops/${id}`, { method: "PUT", body: JSON.stringify(crop) }),
  deleteCrop: (id) => request(`/api/crops/${id}`, { method: "DELETE" }),

  // Consumer cart and orders
  getCart: () => request("/api/cart"),
  saveCart: (items) =>
    request("/api/cart", { method: "PUT", body: JSON.stringify({ items }) }),
  listOrders: () => request("/api/orders"),
  createOrder: ({ items, customer }) =>
    request("/api/orders", {
      method: "POST",
      body: JSON.stringify({ items, customer }),
    }),

  chat: ({ message, sessionId, language }) =>
    request("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, sessionId, language }),
    }),
};

export default api;
