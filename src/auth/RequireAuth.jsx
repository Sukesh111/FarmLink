import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getSession } from "./session";

/**
 * Blocks a page until the user signs in with the right account type.
 */
function RequireAuth({ role, children }) {
  const location = useLocation();
  const session = getSession();

  if (!session) {
    const loginPath = role === "consumer" ? "/consumer-login" : "/farmer-login";
    return <Navigate to={loginPath} replace state={{ from: location.pathname }} />;
  }

  if (role && session.user?.role !== role) {
    return (
      <Navigate
        to={session.user?.role === "consumer" ? "/consumer-dashboard" : "/farmer-dashboard"}
        replace
      />
    );
  }

  return children;
}

export default RequireAuth;
