import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./RoleLogin.css";
import { api } from "../api/client";
import { saveSession } from "../auth/session";

// The Google button appears only when a Google client ID is set.
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

function RoleLogin({ role }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const googleButton = useRef(null);

  const isFarmer = role === "farmer";
  const destination = isFarmer ? "/farmer-dashboard" : "/consumer-dashboard";
  const isSignup = mode === "signup";

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setPassword("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const session = isSignup
        ? await api.register({
            name,
            email,
            phone,
            password,
            role,
            address: "",
          })
        : await api.login({ email, password, role });

      saveSession(session);
      navigate(destination);
    } catch (loginError) {
      setError(loginError.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Google sign-in uses the official Google button.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleButton.current) return undefined;

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (!window.google?.accounts?.id || !googleButton.current) return;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          setError("");
          setBusy(true);
          try {
            const session = await api.googleLogin({
              credential: response.credential,
              role,
            });
            saveSession(session);
            navigate(destination);
          } catch (googleError) {
            setError(googleError.message || "Google sign-in failed.");
          } finally {
            setBusy(false);
          }
        },
      });

      window.google.accounts.id.renderButton(googleButton.current, {
        theme: "outline",
        size: "large",
        width: 320,
        text: "continue_with",
      });
    };

    document.body.appendChild(script);

    return () => {
      script.remove();
    };
  }, [role, destination, navigate]);

  return (
    <div className="role-login-page">
      <div className="login-decoration">
        <Link to="/" className="login-brand">
          🌱 FarmLink
        </Link>

        <div className="login-decoration-content">
          <span>{isFarmer ? "🌾" : "🛒"}</span>
          <h2>
            {isFarmer
              ? "Grow your opportunities."
              : "Discover fresher possibilities."}
          </h2>
          <p>
            {isFarmer
              ? "Connect with buyers, explore markets and manage your agricultural produce."
              : "Explore agricultural produce and connect with suppliers through FarmLink."}
          </p>
        </div>

        <small>Connecting farms to markets.</small>
      </div>

      <div className="login-form-area">
        <Link to="/" className="login-back-home">
          ← Back to Home
        </Link>

        <div className="login-form-card">
          <div className="login-mobile-brand">🌱 FarmLink</div>

          <span className="login-role-label">
            {isFarmer ? "FARMER PORTAL" : "CONSUMER PORTAL"}
          </span>

          <h1>
            {isSignup
              ? isFarmer
                ? "Create your farmer account"
                : "Create your consumer account"
              : isFarmer
              ? "Welcome back, Farmer!"
              : "Welcome to FarmLink!"}
          </h1>

          <p className="login-subtitle">
            {isSignup
              ? `Sign up to start using your ${isFarmer ? "farmer" : "consumer"} account.`
              : `Sign in to continue to your ${isFarmer ? "farmer" : "consumer"} account.`}
          </p>

          <div className="login-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              className={!isSignup ? "active" : ""}
              onClick={() => switchMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              className={isSignup ? "active" : ""}
              onClick={() => switchMode("signup")}
            >
              Sign up
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {isSignup && (
              <>
                <label htmlFor="signup-name">Full Name</label>
                <input
                  id="signup-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />

                <label htmlFor="signup-phone">Mobile Number (optional)</label>
                <input
                  id="signup-phone"
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  pattern="[0-9]{10}"
                  maxLength="10"
                />
              </>
            )}

            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="login-password">Password</label>
            <div className="login-password-wrapper">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder={
                  isSignup ? "Choose a password (6+ characters)" : "Enter your password"
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={isSignup ? 6 : 4}
                required
              />
              <button
                type="button"
                className="show-password-button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {error && <p className="login-error">{error}</p>}

            <button
              type="submit"
              className="login-submit-button"
              disabled={busy}
            >
              {busy
                ? "Please wait..."
                : isSignup
                ? `Create ${isFarmer ? "Farmer" : "Consumer"} Account →`
                : `Login to ${isFarmer ? "Farmer" : "Consumer"} Account →`}
            </button>
          </form>

          {GOOGLE_CLIENT_ID && (
            <div className="login-google">
              <span>or</span>
              <div ref={googleButton} className="login-google-button" />
            </div>
          )}

          {isSignup ? (
            <p className="login-switch">
              Already have an account?{" "}
              <button type="button" className="login-link-button" onClick={() => switchMode("login")}>
                Sign in
              </button>
            </p>
          ) : (
            <p className="login-switch">
              New to FarmLink?{" "}
              <button type="button" className="login-link-button" onClick={() => switchMode("signup")}>
                Create an account
              </button>
            </p>
          )}

          <div className="login-demo-note">
            <strong>Demo account</strong>
            <p>
              {isFarmer ? "farmer@farmlink.in" : "consumer@farmlink.in"} /{" "}
              {isFarmer ? "farm1234" : "shop1234"}
            </p>
          </div>

          <p className="login-switch">
            {isFarmer ? "Looking to buy produce?" : "Are you a farmer?"}{" "}
            <Link to={isFarmer ? "/consumer-login" : "/farmer-login"}>
              {isFarmer ? "Consumer Login" : "Farmer Login"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default RoleLogin;
