import React, { useEffect, useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import "./FarmerDashboard.css";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { clearSession, currentUser } from "../auth/session";

const emptyStats = [
  { title: "Listed Crops", value: "0", icon: "🌾" },
  { title: "Active Offers", value: "0", icon: "🤝" },
  { title: "Buyer Matches", value: "0", icon: "👥" },
  { title: "Orders", value: "0", icon: "📦" }
];

function FarmerDashboard() {
  const navigate = useNavigate();
  const user = currentUser();
  const [crops, setCrops] = useState([]);

  // Crops come from the database, so every device shows the same list.
  useEffect(() => {
    let cancelled = false;

    function refresh() {
      api
        .listCrops()
        .then((data) => {
          if (!cancelled) setCrops(data.crops || []);
        })
        .catch(() => {
          // Keep the last list; My Crops shows the error.
        });
    }

    refresh();
    window.addEventListener("focus", refresh);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
    };
  }, []);

  function handleLogout() {
    clearSession();
    navigate("/");
  }

  const stats = emptyStats.map((stat) =>
    stat.title === "Listed Crops"
      ? { ...stat, value: String(crops.length).padStart(2, "0") }
      : stat
  );

  return (
    <DashboardLayout activePage="Overview">

      <main className="dashboard-main">

        <header className="dashboard-header">
          <div>
            <h2>Farmer Dashboard</h2>
            <p>Manage your farm and explore market opportunities.</p>
          </div>

          <div className="profile">

            <span>🔔</span>
            <span className="avatar">
              {(user?.name || "Farmer").charAt(0).toUpperCase()}
            </span>
            <span>{user?.name || "Farmer"}</span>
            <button
              type="button"
              className="farmer-logout-button"
              onClick={handleLogout}
            >
              <span>↪</span> Logout
            </button>
          </div>
        </header>

        <section className="welcome-section">
          <div>
            <h1>Welcome back, {user?.name || "Farmer"}! 👋</h1>
            <p>
              Here's an overview of your agricultural marketplace.
            </p>
  
          </div>

          <Link to="/my-crops" className="add-crop-button">
  + Add Crop
</Link>
        </section>

        <section className="stats-grid">
          {stats.map((stat) => (
            <div className="stat-card" key={stat.title}>
              <span className="stat-icon">{stat.icon}</span>
              <p>{stat.title}</p>
              <h2>{stat.value}</h2>
            </div>
          ))}
        </section>

        <section className="dashboard-sections">

          <div className="content-card crops-card">
            <div className="card-heading">
              <h3>My Listed Crops</h3>
              <Link to="/my-crops">View All</Link>
            </div>

            {crops.length === 0 ? (
              <div className="crop-row">
                <div>
                  <strong>No crops listed yet</strong>
                  <p>Add your first crop to see it here.</p>
                </div>
              </div>
            ) : (
              crops.map((crop) => (
                <div className="crop-row" key={crop.id}>
                  <div>
                    <strong>{crop.name}</strong>
                    <p>
                      {crop.quantity} {crop.unit}
                      {crop.location ? ` · ${crop.location}` : ""}
                    </p>
                  </div>

                  <div>
                    <strong>₹{crop.price}/{crop.unit}</strong>
                    <span className={`crop-status ${String(crop.status).toLowerCase()}`}>
                      {crop.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="content-card market-card">
            <h3>Market Insights</h3>
            <p>Explore commodity prices and market opportunities.</p>

            <div className="market-highlight">
              <span>🌾</span>
              <div>
                <strong>Market Price Trends</strong>
                <p>Compare prices across nearby markets.</p>
              </div>
            </div>

            <Link to="/market-prices" className="market-btn">
              Explore Market Prices →
            </Link>
          </div>

        </section>

      </main>

    </DashboardLayout>
  );
}

export default FarmerDashboard;
