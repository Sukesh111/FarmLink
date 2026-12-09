import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./ConsumerDashboard.css";
import ProductDetails from "../components/ProductDetails";
import api from "../api/client";
import { clearSession, currentUser } from "../auth/session";

function formatMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return number.toFixed(2).replace(/\.00$/, "");
}

/**
 * All 19 commodities of the market workbook.
 * `commodity` links a product to the daily price data, so the card shows the
 * cheapest market price of the latest date (see Daily Prices in the workbook).
 * `price` is the same value as a fallback when the API is not reachable.
 * Milk is the Nandini 500 ml pouch at the KMF retail price of 1 Nov 2026.
 */
const products = [
  {
    id: 1,
    name: "Fresh Tomatoes",
    commodity: "Tomato",
    category: "Vegetables",
    price: 38.7,
    source: "Zepto",
    unit: "kg",
    location: "Bengaluru",
    farmer: "Green Valley Farms",
    image:
      "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?w=600",
    tag: "Fresh Harvest",
  },
  {
    id: 2,
    name: "Red Onions",
    commodity: "Onion",
    category: "Vegetables",
    price: 40.4,
    source: "JioMart",
    unit: "kg",
    location: "Mysuru",
    farmer: "Nature's Basket",
    image:
      "https://images.unsplash.com/photo-1508747703725-719777637510?w=600",
    tag: "Popular",
  },
  {
    id: 3,
    name: "Fresh Potatoes",
    commodity: "Potato",
    category: "Vegetables",
    price: 25.04,
    source: "JioMart",
    unit: "kg",
    location: "Hassan",
    farmer: "Annapurna Farms",
    image:
      "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=600",
    tag: "Good Value",
  },
  {
    id: 4,
    name: "Basmati Rice",
    commodity: "Rice",
    category: "Grains",
    price: 43.02,
    source: "Local Stores",
    unit: "kg",
    location: "Hassan",
    farmer: "Harvest Fields",
    image: "/products/rice.jpg",
    tag: "Premium Staple",
  },
  {
    id: 5,
    name: "Whole Wheat",
    commodity: "Wheat",
    category: "Grains",
    price: 28.59,
    source: "Local Stores",
    unit: "kg",
    location: "Mysuru",
    farmer: "Green Valley Farms",
    image: "/products/wheat.jpg",
    tag: "Farm Fresh",
  },
  {
    id: 6,
    name: "Wheat Atta",
    commodity: "Atta (Wheat)",
    category: "Grains",
    price: 34.77,
    source: "Local Stores",
    unit: "kg",
    location: "Bengaluru",
    farmer: "Annapurna Farms",
    image: "/products/atta.jpg",
    tag: "Daily Essential",
  },
  {
    id: 7,
    name: "Tur / Arhar Dal",
    commodity: "Tur / Arhar Dal",
    category: "Pulses",
    price: 114.48,
    source: "Local Stores",
    unit: "kg",
    location: "Mysuru",
    farmer: "Nature's Basket",
    image: "/products/tur-dal.jpg",
    tag: "Kitchen Staple",
  },
  {
    id: 8,
    name: "Chana Dal",
    commodity: "Chana Dal",
    category: "Pulses",
    price: 81.91,
    source: "Local Stores",
    unit: "kg",
    location: "Hassan",
    farmer: "Harvest Fields",
    image: "/products/chana-dal.jpg",
    tag: "Protein Rich",
  },
  {
    id: 9,
    name: "Moong Dal",
    commodity: "Moong Dal",
    category: "Pulses",
    price: 104.1,
    source: "Local Stores",
    unit: "kg",
    location: "Bengaluru",
    farmer: "Green Valley Farms",
    image: "/products/moong-dal.jpg",
    tag: "Light & Easy",
  },
  {
    id: 10,
    name: "Urad Dal",
    commodity: "Urad Dal",
    category: "Pulses",
    price: 114.09,
    source: "Local Stores",
    unit: "kg",
    location: "Mysuru",
    farmer: "Hilltop Produce",
    image: "/products/urad-dal.jpg",
    tag: "Popular",
  },
  {
    id: 11,
    name: "Masoor Dal",
    commodity: "Masoor Dal",
    category: "Pulses",
    price: 83.5,
    source: "Local Stores",
    unit: "kg",
    location: "Hassan",
    farmer: "Annapurna Farms",
    image: "/products/masoor-dal.jpg",
    tag: "Quick Cook",
  },
  {
    id: 12,
    name: "White Sugar",
    commodity: "Sugar",
    category: "Pantry",
    price: 55.62,
    source: "JioMart",
    unit: "kg",
    location: "Bengaluru",
    farmer: "Harvest Fields",
    image: "/products/sugar.jpg",
    tag: "Fine Grain",
  },
  {
    id: 13,
    name: "Jaggery (Gur)",
    commodity: "Gur (Jaggery)",
    category: "Pantry",
    price: 61.44,
    source: "Local Stores",
    unit: "kg",
    location: "Mysuru",
    farmer: "Nature's Basket",
    image: "/products/jaggery.jpg",
    tag: "Traditional",
  },
  {
    id: 14,
    name: "Nandini Toned Milk",
    commodity: null,
    category: "Dairy",
    price: 27,
    source: "Nandini · KMF",
    unit: "500 ml pouch",
    location: "Bengaluru",
    farmer: "Karnataka Milk Federation",
    image: "/products/milk.jpg",
    tag: "Nandini",
  },
  {
    id: 15,
    name: "Sunflower Oil",
    commodity: "Sunflower Oil",
    category: "Oils",
    price: 187.38,
    source: "JioMart",
    unit: "litre",
    location: "Bengaluru",
    farmer: "Sunrise Orchards",
    image: "/products/sunflower-oil.jpg",
    tag: "Refined",
  },
  {
    id: 16,
    name: "Mustard Oil",
    commodity: "Mustard Oil",
    category: "Oils",
    price: 196.01,
    source: "JioMart",
    unit: "litre",
    location: "Mysuru",
    farmer: "Hilltop Produce",
    image: "/products/mustard-oil.jpg",
    tag: "Kachi Ghani",
  },
  {
    id: 17,
    name: "Groundnut Oil",
    commodity: "Groundnut Oil",
    category: "Oils",
    price: 203.03,
    source: "JioMart",
    unit: "litre",
    location: "Hassan",
    farmer: "Green Valley Farms",
    image: "/products/groundnut-oil.jpg",
    tag: "Cold Pressed",
  },
  {
    id: 18,
    name: "Assam Tea",
    commodity: "Tea",
    category: "Pantry",
    price: 274.24,
    source: "JioMart",
    unit: "kg",
    location: "Bengaluru",
    farmer: "Harvest Fields",
    image: "/products/tea.jpg",
    tag: "Strong Brew",
  },
  {
    id: 19,
    name: "Iodised Salt",
    commodity: "Salt (Iodised)",
    category: "Pantry",
    price: 24.52,
    source: "JioMart",
    unit: "kg",
    location: "Mysuru",
    farmer: "Nature's Basket",
    image: "/products/salt.jpg",
    tag: "Daily Use",
  },
];

/**
 * Verified farmers who sell on FarmLink.
 * Replace these records and photos with the real farmer data before launch.
 */
const farmers = [
  {
    id: 1,
    name: "Ramesh Gowda",
    village: "Devanahalli, Bengaluru Rural",
    crops: ["Tomato", "Onion"],
    phone: "+91 98450 21736",
    land: "4 acres",
    since: "2019",
    photo: "/farmers/farmer-1.jpg",
  },
  {
    id: 2,
    name: "Savitha Bai",
    village: "Hoskote, Bengaluru Rural",
    crops: ["Tomato", "Potato"],
    phone: "+91 97400 83619",
    land: "2.5 acres",
    since: "2020",
    photo: "/farmers/farmer-2.jpg",
  },
  {
    id: 3,
    name: "Manoj Kumar S.",
    village: "Mandya",
    crops: ["Rice", "Wheat"],
    phone: "+91 96323 48115",
    land: "6 acres",
    since: "2018",
    photo: "/farmers/farmer-3.jpg",
  },
  {
    id: 4,
    name: "Basavaraju H. N.",
    village: "Sakleshpur, Hassan",
    crops: ["Potato", "Groundnut Oil"],
    phone: "+91 94483 62190",
    land: "3 acres",
    since: "2017",
    photo: "/farmers/farmer-4.jpg",
  },
  {
    id: 5,
    name: "Jayamma H.",
    village: "Sagar, Shivamogga",
    crops: ["Tur / Arhar Dal", "Moong Dal"],
    phone: "+91 94496 27384",
    land: "2 acres",
    since: "2021",
    photo: "/farmers/farmer-5.jpg",
  },
  {
    id: 6,
    name: "Shivappa B. H.",
    village: "Koppa, Chikmagalur",
    crops: ["Tea", "Milk"],
    phone: "+91 94482 15609",
    land: "5 acres",
    since: "2016",
    photo: "/farmers/farmer-6.jpg",
  },
];

const categories = [
  { name: "All", icon: "🌱" },
  { name: "Vegetables", icon: "🥬" },
  { name: "Grains", icon: "🌾" },
  { name: "Pulses", icon: "🫘" },
  { name: "Dairy", icon: "🥛" },
  { name: "Oils", icon: "🫗" },
  { name: "Pantry", icon: "🧂" },
];

function formatPrice(value) {
  if (!Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function ConsumerDashboard() {
  const navigate = useNavigate();

  function handleLogout() {
    clearSession();
    navigate("/");
  }

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const [showOrders, setShowOrders] = useState(false);

const [orders, setOrders] = useState([]);

const user = currentUser();

const [customerDetails, setCustomerDetails] = useState({
  name: user?.name || "",
  phone: user?.phone || "",
  address: user?.address || "",
});

const [cart, setCart] = useState([]);
const [livePrices, setLivePrices] = useState({});

// The cart and the order list come from the database.
const cartLoaded = useRef(false);
useEffect(() => {
  let cancelled = false;

  api
    .getCart()
    .then((data) => {
      if (cancelled) return;
      setCart(
        (data.items || []).map((item) => ({
          id: item.productId,
          name: item.name,
          price: item.price,
          unit: item.unit,
          image: item.image,
          quantity: item.quantity,
        }))
      );
    })
    .catch(() => {})
    .finally(() => {
      cartLoaded.current = true;
    });

  api
    .listOrders()
    .then((data) => {
      if (cancelled) return;
      setOrders(
        (data.orders || []).map((order) => ({
          ...order,
          orderDate: new Date(order.orderDate).toLocaleString(),
          items: (order.items || []).map((item) => ({
            ...item,
            id: item.productId,
          })),
        }))
      );
    })
    .catch(() => {});

  return () => {
    cancelled = true;
  };
}, []);

// Save the cart in the database after each change.
useEffect(() => {
  if (!cartLoaded.current) return;

  const timer = setTimeout(() => {
    api
      .saveCart(
        cart.map((item) => ({
          productId: item.id,
          name: item.name,
          price: item.price,
          unit: item.unit,
          quantity: item.quantity,
          image: item.image,
        }))
      )
      .catch(() => {});
  }, 500);

  return () => clearTimeout(timer);
}, [cart]);

// Latest market prices from the API (same data as the workbook).
useEffect(() => {
  let cancelled = false;

  api
    .latestPrices()
    .then((data) => {
      if (cancelled) return;
      const names = new Map(
        (data.sources || []).map((source) => [
          source.key,
          source.isGovt
            ? "Govt benchmark"
            : source.displayName || source.name,
        ])
      );
      const next = {};

      for (const row of data.rows || []) {
        const offers = Object.entries(row.prices || {}).filter(
          ([, value]) => typeof value === "number" && value > 0
        );
        if (!offers.length) continue;
        const [key, value] = offers.reduce((min, offer) =>
          offer[1] < min[1] ? offer : min
        );
        next[row.commodity] = {
          price: value,
          source: names.get(key) || key,
          date: data.date || null,
        };
      }

      setLivePrices(next);
    })
    .catch(() => {
      // Keep the workbook fallback prices.
    });

  return () => {
    cancelled = true;
  };
}, []);

const catalogue = products.map((product) => {
  const live = product.commodity ? livePrices[product.commodity] : null;
  if (!live) return product;
  return {
    ...product,
    price: live.price,
    source: live.source,
  };
});


const handleAddToCart = (product) => {
  setCart((previousCart) => {
    const existingProduct = previousCart.find(
      (item) => item.id === product.id
    );

    if (existingProduct) {
      return previousCart.map((item) =>
        item.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
    }

    return [...previousCart, { ...product, quantity: 1 }];
  });

  setSelectedProduct(null);
};

const updateCartQuantity = (productId, change) => {
  setCart((previousCart) =>
    previousCart
      .map((item) =>
        item.id === productId
          ? { ...item, quantity: item.quantity + change }
          : item
      )
      .filter((item) => item.quantity > 0)
  );
};

const removeFromCart = (productId) => {
  setCart((previousCart) =>
    previousCart.filter((item) => item.id !== productId)
  );
};

const cartTotal = cart.reduce(
  (total, item) => total + item.price * item.quantity,
  0
);
const handlePlaceOrder = async (e) => {
  e.preventDefault();

  if (cart.length === 0) {
    alert("Your cart is empty!");
    return;
  }

  try {
    const data = await api.createOrder({
      items: cart,
      customer: customerDetails,
    });

    const savedOrder = data.order;

    setOrders((previous) => [
      ...previous,
      {
        ...savedOrder,
        orderDate: new Date(savedOrder.orderDate).toLocaleString(),
        items: (savedOrder.items || []).map((item) => ({
          ...item,
          id: item.productId,
        })),
      },
    ]);

    setLastOrder({ ...savedOrder, items: [...cart] });
    setCart([]);
    setShowCheckout(false);
  } catch (error) {
    alert(error.message || "Could not place the order. Please try again.");
  }
};


  const filteredProducts = catalogue.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      product.farmer.toLowerCase().includes(search.toLowerCase()) ||
      product.location.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      activeCategory === "All" ||
      product.category === activeCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="consumer-dashboard">

      {/* NAVIGATION BAR */}
      <nav className="consumer-navbar">
  <Link to="/" className="consumer-brand">
    <span>🌱</span> FarmLink
  </Link>

  <div className="consumer-nav-links">
    <a href="#home">Home</a>
    <a href="#products">Browse Produce</a>
    <a href="#farmers">Our Farmers</a>
  </div>

  <div className="consumer-nav-actions">
    

    {/* Shopping Cart Indicator */}
    <button
  className="consumer-cart-indicator"
  onClick={() => setShowCart(true)}
>
  🛒 Cart (
  {cart.reduce((total, item) => total + item.quantity, 0)}
  )
</button>
<button
  className="consumer-orders-button"
  onClick={() => setShowOrders(true)}
>
  📦 My Orders
</button>

    {/* Logout */}
    <button
      type="button"
      className="consumer-logout"
      onClick={handleLogout}
    >
      Logout ↗
    </button>

  </div>
</nav>

      <main className="consumer-main">

        {/* WELCOME SECTION */}
        <section className="consumer-welcome" id="home">
          <div className="consumer-welcome-content">
            <span className="consumer-eyebrow">
              YOUR AGRICULTURAL MARKETPLACE
            </span>

            <h1>
              Fresh from farms,
              <br />
              <span>straight to you.</span>
            </h1>

            <p>
              Discover quality agricultural produce, compare prices
              and connect directly with trusted farmers.
            </p>

            <a href="#products" className="consumer-explore-button">
              Explore Products →
            </a>
          </div>

          <div className="consumer-welcome-visual">
            <img
              src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=900"
              alt="Fresh vegetables at a farmers market"
            />

            <div className="consumer-image-note">
              <span>🌿</span>
              <div>
                <strong>Farm Fresh Produce</strong>
                <small>Direct farmer connections</small>
              </div>
            </div>
          </div>
        </section>

        {/* SEARCH SECTION */}
        <section className="consumer-search-section">
          <div>
            <h2>What are you looking for?</h2>
            <p>Find fresh produce from farmers near you.</p>
          </div>

          <div className="consumer-search-box">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search tomatoes, onions, fruits..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </section>

        {/* CATEGORIES */}
        <section className="consumer-category-section">
          <div className="consumer-section-heading">
            <div>
              <span>EXPLORE</span>
              <h2>Shop by Category</h2>
            </div>
          </div>

          <div className="consumer-category-list">
            {categories.map((category) => (
              <button
                key={category.name}
                className={`consumer-category-button ${
                  activeCategory === category.name ? "active" : ""
                }`}
                onClick={() => setActiveCategory(category.name)}
              >
                <span>{category.icon}</span>
                {category.name}
              </button>
            ))}
          </div>
        </section>

        {/* PRODUCTS */}
        <section className="consumer-products-section" id="products">
          <div className="consumer-section-heading">
            <div>
              <span>HANDPICKED FOR YOU</span>
              <h2>Available Produce</h2>
            </div>

            <p>{filteredProducts.length} products found</p>
          </div>

          <div className="consumer-product-grid">
            {filteredProducts.length > 0 ? (
              filteredProducts.map((product) => (
                <article className="consumer-product-card" key={product.id}>
                  <div className="consumer-product-image">
                    <img src={product.image} alt={product.name} />
                    <span className="consumer-product-tag">
                      {product.tag}
                    </span>
                  </div>

                  <div className="consumer-product-info">
                    <span className="consumer-product-category">
                      {product.category}
                    </span>

                    <h3>{product.name}</h3>

                    <p className="consumer-product-farmer">
                      🌱 {product.farmer}
                    </p>

                    <p className="consumer-product-location">
                      📍 {product.location}
                    </p>

                    <div className="consumer-product-bottom">
                      <div>
                        <strong>₹{formatPrice(product.price)}</strong>
                        <small> / {product.unit}</small>
                      </div>

                      <button
  className="consumer-view-button"
  onClick={() => setSelectedProduct(product)}
>
  View Details →
</button>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="consumer-no-products">
                <span>🔍</span>
                <h3>No products found</h3>
                <p>Try another search or select a different category.</p>
                <button
                  onClick={() => {
                    setSearch("");
                    setActiveCategory("All");
                  }}
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>
        </section>

        {/* FARMER CONNECTION SECTION */}
        <section className="consumer-farmers-list" id="farmers">
          <div className="consumer-farmers-heading">
            <div>
              <h2>Our Farmers</h2>
              <p>Verified farmers in the FarmLink network.</p>
            </div>
            <span className="consumer-farmers-count">
              {farmers.length} VERIFIED
            </span>
          </div>

          <div className="consumer-farmers-grid">
            {farmers.map((farmer) => (
              <article className="consumer-farmer-card" key={farmer.id}>
                <img
                  className="consumer-farmer-photo"
                  src={farmer.photo}
                  alt={`${farmer.name}, farmer from ${farmer.village}`}
                />

                <div className="consumer-farmer-body">
                  <h3>{farmer.name}</h3>
                  <p className="consumer-farmer-village">
                    📍 {farmer.village}
                  </p>

                  <div className="consumer-farmer-crops">
                    {farmer.crops.map((crop) => (
                      <span key={crop}>{crop}</span>
                    ))}
                  </div>

                  <div className="consumer-farmer-contact">
                    <a href={`tel:${farmer.phone.replace(/\s/g, "")}`}>
                      {farmer.phone}
                    </a>
                    <small>
                      {farmer.land} · Farming since {farmer.since}
                    </small>
                  </div>

                  <p className="consumer-farmer-verified">
                    ✓ Verified farmer
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="consumer-farmer-section">
          <div className="consumer-farmer-intro">
            <span>GROWING TOGETHER</span>
            <h2>Supporting farmers. Bringing freshness closer.</h2>
            <p>
              FarmLink helps consumers discover agricultural produce
              while giving farmers better opportunities to reach buyers.
            </p>
          </div>

          <div className="consumer-farmer-icon">🤝</div>
        </section>

      </main>

            <footer className="consumer-footer">
        <strong>🌱 FarmLink</strong>
        <p>Connecting farms with the people who need them.</p>
        <small>© 2026 FarmLink. All rights reserved.</small>
      </footer>

{/* CHECKOUT */}
{showCheckout && (
  <div className="checkout-overlay">
    <div className="checkout-panel">
      <div className="checkout-header">
        <h2>Complete Your Order</h2>
        <button onClick={() => setShowCheckout(false)}>×</button>
      </div>

      <form onSubmit={handlePlaceOrder}>
        <h3>Delivery Details</h3>

        <label>Full Name</label>
        <input
          type="text"
          placeholder="Enter your name"
          value={customerDetails.name}
          onChange={(e) =>
            setCustomerDetails({
              ...customerDetails,
              name: e.target.value,
            })
          }
          required
        />

        <label>Mobile Number</label>
        <input
          type="tel"
          placeholder="10-digit mobile number"
          value={customerDetails.phone}
          onChange={(e) =>
            setCustomerDetails({
              ...customerDetails,
              phone: e.target.value,
            })
          }
          pattern="[0-9]{10}"
          maxLength="10"
          required
        />

        <label>Delivery Address</label>
        <textarea
          placeholder="Enter your complete delivery address"
          value={customerDetails.address}
          onChange={(e) =>
            setCustomerDetails({
              ...customerDetails,
              address: e.target.value,
            })
          }
          required
        />

        <div className="checkout-order-summary">
          <h3>Order Summary</h3>

          {cart.map((item) => (
            <div className="checkout-summary-item" key={item.id}>
              <span>
                {item.name} × {item.quantity}
              </span>
              <strong>₹{formatMoney(item.price * item.quantity)}</strong>
            </div>
          ))}

          <div className="checkout-total">
            <strong>Total Amount</strong>
            <strong>₹{formatMoney(cartTotal)}</strong>
          </div>
        </div>

        <p className="checkout-demo-note">
          Demo checkout: no payment will be collected.
        </p>

        <button type="submit" className="place-order-button">
          Place Order →
        </button>
      </form>
    </div>
  </div>
)}

{/* ORDER CONFIRMATION */}
{lastOrder && (
  <div className="checkout-overlay">
    <div className="order-confirmation">
      <div className="order-success-icon">✓</div>

      <h2>Order Placed Successfully!</h2>
      <p>Thank you for choosing FarmLink.</p>

      <div className="confirmation-details">
        <p>
          Order ID: <strong>{lastOrder.orderId}</strong>
        </p>
        <p>
          Customer: <strong>{lastOrder.customer.name}</strong>
        </p>
        <p>
          Total: <strong>₹{formatMoney(lastOrder.total)}</strong>
        </p>
        <p>
          Status: <strong>{lastOrder.status}</strong>
        </p>
      </div>

      <button
        className="place-order-button"
        onClick={() => setLastOrder(null)}
      >
        Continue Shopping
      </button>
    </div>
  </div>
)}

{/* MY ORDERS PANEL */}
{showOrders && (
  <div
    className="orders-overlay"
    onClick={() => setShowOrders(false)}
  >
    <div
      className="orders-panel"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="orders-panel-header">
        <div>
          <span>YOUR PURCHASES</span>
          <h2>My Orders 📦</h2>
        </div>

        <button onClick={() => setShowOrders(false)}>
          ×
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="orders-empty">
          <h3>No orders yet!</h3>
          <p>Your purchases will appear here.</p>
        </div>
      ) : (
        <div className="orders-list">
          {[...orders].reverse().map((order) => (
            <div className="buyer-order-card" key={order.orderId}>
              <div className="buyer-order-top">
                <div>
                  <span>ORDER ID</span>
                  <h3>{order.orderId}</h3>
                </div>

                <span className="buyer-order-status">
                  {order.status}
                </span>
              </div>

              <p className="buyer-order-date">
                Placed on: {order.orderDate}
              </p>

              <div className="buyer-order-products">
                {order.items.map((item) => (
                  <div key={item.id}>
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <strong>
                      ₹{formatMoney(item.price * item.quantity)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="buyer-order-bottom">
                <span>Total Amount</span>
                <strong>₹{formatMoney(order.total)}</strong>
              </div>

              <div className="buyer-delivery-details">
                <strong>Delivery Address</strong>
                <p>{order.customer.address}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
)}


      {/* SHOPPING CART */}
{showCart && (
  <div
    className="cart-overlay"
    onClick={() => setShowCart(false)}
  >
    <div
      className="cart-panel"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="cart-header">
        <h2>Your Shopping Cart 🛒</h2>

        <button onClick={() => setShowCart(false)}>
          ×
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="empty-cart">
          <h3>Your cart is empty</h3>
          <p>Explore fresh produce from our farmers!</p>
        </div>
      ) : (
        <>
          <div className="cart-items">
            {cart.map((item) => (
              <div className="cart-item" key={item.id}>
                <img src={item.image} alt={item.name} />

                <div className="cart-item-info">
                  <h3>{item.name}</h3>
                  <p>₹{item.price} / {item.unit}</p>

                  <div className="cart-quantity">
                    <button
                      onClick={() =>
                        updateCartQuantity(item.id, -1)
                      }
                    >
                      −
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      onClick={() =>
                        updateCartQuantity(item.id, 1)
                      }
                    >
                      +
                    </button>
                  </div>

                  <button
                    className="cart-remove"
                    onClick={() => removeFromCart(item.id)}
                  >
                    Remove
                  </button>
                </div>

                <strong>
                  ₹{formatMoney(item.price * item.quantity)}
                </strong>
              </div>
            ))}
          </div>

          <div className="cart-summary">
            <h3>
              Total: <span>₹{formatMoney(cartTotal)}</span>
            </h3>

            <button
              className="checkout-button"
              onClick={() => {
                setShowCart(false);
                setShowCheckout(true);
              }}
            >
              Proceed to Checkout →
            </button>
          </div>
        </>
      )}
    </div>
  </div>
)}

      {/* PRODUCT DETAILS POPUP */}
      {selectedProduct && (
        <ProductDetails
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
        />
      )}

    </div>
       
  );
}

export default ConsumerDashboard;