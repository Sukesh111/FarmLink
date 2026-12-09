/**
 * Login session helpers.
 * The token and user are kept in localStorage so a refresh keeps the login.
 */
const SESSION_KEY = "farmlink_session";

export function getSession() {
  try {
    const saved = localStorage.getItem(SESSION_KEY);
    if (!saved) return null;
    const session = JSON.parse(saved);
    if (!session?.token || !session?.user) return null;
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // The login still works for this tab.
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    // Old demo data of earlier versions.
    localStorage.removeItem("farmerCrops");
    localStorage.removeItem("farmLinkOrders");
  } catch {
    // Nothing to clear.
  }
}

export function authToken() {
  return getSession()?.token || "";
}

export function currentUser() {
  return getSession()?.user || null;
}
