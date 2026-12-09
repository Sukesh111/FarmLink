import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import Home from "./pages/Home";
import FarmerLogin from "./pages/FarmerLogin";
import ConsumerLogin from "./pages/ConsumerLogin";
import ConsumerDashboard from "./pages/ConsumerDashboard";

import FarmerDashboard from "./pages/FarmerDashboard";
import MyCrops from "./pages/MyCrops";
import MarketPrices from "./pages/MarketPrices";
import BuyerDiscovery from "./pages/BuyerDiscovery";
import Orders from "./pages/Orders";

// Additive widgets: price assistant chat + site-wide translator.
import ChatWidget from "./components/ChatWidget";
import TranslateWidget from "./components/TranslateWidget";
import RequireAuth from "./auth/RequireAuth";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Main Landing Page */}
        <Route path="/" element={<Home />} />

        {/* Login Pages */}
        <Route path="/farmer-login" element={<FarmerLogin />} />
        <Route path="/consumer-login" element={<ConsumerLogin />} />

        {/* Farmer Portal: needs a farmer login */}
        <Route
          path="/farmer-dashboard"
          element={
            <RequireAuth role="farmer">
              <FarmerDashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/my-crops"
          element={
            <RequireAuth role="farmer">
              <MyCrops />
            </RequireAuth>
          }
        />
        <Route
          path="/market-prices"
          element={
            <RequireAuth role="farmer">
              <MarketPrices />
            </RequireAuth>
          }
        />
        <Route
          path="/find-buyers"
          element={
            <RequireAuth role="farmer">
              <BuyerDiscovery />
            </RequireAuth>
          }
        />
        <Route
          path="/orders"
          element={
            <RequireAuth role="farmer">
              <Orders />
            </RequireAuth>
          }
        />

        {/* Consumer Portal: needs a consumer login */}
        <Route
          path="/consumer-dashboard"
          element={
            <RequireAuth role="consumer">
              <ConsumerDashboard />
            </RequireAuth>
          }
        />

        {/* Unknown Routes */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>

      <TranslateWidget />
      <ChatWidget />
    </BrowserRouter>
  );
}

export default App;
