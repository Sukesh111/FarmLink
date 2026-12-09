import React, { useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import "./BuyerDiscovery.css";

/*
  Every commodity of the FarmLink market data.
  The crop filter on this page is built from this list.
*/
const commodities = [
  "Tomato",
  "Onion",
  "Potato",
  "Rice",
  "Wheat",
  "Atta (Wheat)",
  "Tur / Arhar Dal",
  "Chana Dal",
  "Moong Dal",
  "Urad Dal",
  "Masoor Dal",
  "Sugar",
  "Gur (Jaggery)",
  "Milk",
  "Sunflower Oil",
  "Mustard Oil",
  "Groundnut Oil",
  "Tea",
  "Salt (Iodised)",
];

/*
  Buyer records shown on this page.
  Every commodity has at least one buyer below.
  Replace the contact fields with the real details of each buyer before launch.
*/
const buyers = [
  {
    id: 1,
    name: "Green Basket Retailers",
    type: "Retailer",
    location: "Bengaluru",
    crops: ["Tomato", "Onion"],
    quantity: "500–1000 kg",
    requirement: "Fresh produce, Grade A",
    description:
      "Chain of 12 neighbourhood vegetable stores. Buys fresh vegetables two times a week and pays on delivery.",
    icon: "🛒",
    contactPerson: "Ramesh Gowda",
    phone: "+91 98450 21736",
    email: "purchase@greenbasket.in",
    address: "No. 42, 4th Cross, HSR Layout, Sector 2, Bengaluru, Karnataka 560102",
    since: "2019",
  },
  {
    id: 2,
    name: "Fresh Harvest Foods",
    type: "Food Processor",
    location: "Mysuru",
    crops: ["Tomato", "Potato"],
    quantity: "1–3 tonnes",
    requirement: "Consistent quality and bulk supply",
    description:
      "Food processing unit that makes tomato paste, sauce and potato chips. Needs steady bulk supply with fixed grading.",
    icon: "🏭",
    contactPerson: "Sunita Rao",
    phone: "+91 97400 83619",
    email: "supply@freshharvestfoods.in",
    address: "Plot 18, Hebbal Industrial Area, Mysuru, Karnataka 570016",
    since: "2017",
  },
  {
    id: 3,
    name: "City Vegetable Traders",
    type: "Wholesaler",
    location: "Bengaluru",
    crops: ["Onion", "Potato"],
    quantity: "800–1500 kg",
    requirement: "Clean, sorted produce",
    description:
      "Wholesale trader at the Yeshwanthpur market. Buys sorted lots daily and collects from the farm gate.",
    icon: "📦",
    contactPerson: "Imran Khan",
    phone: "+91 99012 45508",
    email: "cityvegetables@yahoo.in",
    address: "Shop 27, APMC Yard, Yeshwanthpur, Bengaluru, Karnataka 560022",
    since: "2015",
  },
  {
    id: 4,
    name: "Daily Fresh Markets",
    type: "Retailer",
    location: "Hassan",
    crops: ["Tomato", "Potato"],
    quantity: "300–700 kg",
    requirement: "Fresh produce with minimal damage",
    description:
      "Retail market chain in Hassan. Buys small lots more often and needs produce packed in crates.",
    icon: "🌿",
    contactPerson: "Prakash Hegde",
    phone: "+91 94483 62190",
    email: "orders@dailyfreshmarkets.in",
    address: "No. 7, Salagame Road, Hassan, Karnataka 573201",
    since: "2020",
  },
  {
    id: 5,
    name: "Agro Supply Network",
    type: "Distributor",
    location: "Mysuru",
    crops: ["Onion", "Tomato"],
    quantity: "2–5 tonnes",
    requirement: "Bulk lots with consistent grading",
    description:
      "Distributor that moves produce to 40 retail outlets in Mysuru and Mandya. Works on monthly contracts.",
    icon: "🚚",
    contactPerson: "Mahesh Patil",
    phone: "+91 90350 77462",
    email: "bulk@agrosupplynetwork.in",
    address: "No. 156, Bannur Road, Kuvempunagar, Mysuru, Karnataka 570023",
    since: "2018",
  },
  {
    id: 6,
    name: "Harvest Food Services",
    type: "Institutional Buyer",
    location: "Bengaluru",
    crops: ["Potato", "Onion", "Rice", "Wheat", "Atta (Wheat)"],
    quantity: "500–1200 kg",
    requirement: "Uniform size and regular supply",
    description:
      "Kitchen supply company for hostels and corporate canteens. Needs uniform size and a weekly delivery schedule.",
    icon: "🍽️",
    contactPerson: "Anita Desai",
    phone: "+91 98861 30947",
    email: "procurement@harvestfs.in",
    address: "No. 21, Old Madras Road, Indiranagar, Bengaluru, Karnataka 560038",
    since: "2016",
  },
  {
    id: 7,
    name: "Kaveri Grain Traders",
    type: "Wholesaler",
    location: "Mandya",
    crops: ["Rice", "Wheat", "Atta (Wheat)"],
    quantity: "3–8 tonnes",
    requirement: "Moisture below 12%, clean grain",
    description:
      "Grain wholesaler at the Mandya APMC. Buys paddy, rice and wheat in bulk after the harvest season.",
    icon: "🌾",
    contactPerson: "Shivanna B. R.",
    phone: "+91 96323 48115",
    email: "kaverigrains@gmail.com",
    address: "Shop 9, APMC Market Yard, Mandya, Karnataka 571401",
    since: "2014",
  },
  {
    id: 8,
    name: "Sri Lakshmi Provisions",
    type: "Retailer",
    location: "Bengaluru",
    crops: ["Sugar", "Gur (Jaggery)", "Salt (Iodised)", "Tea"],
    quantity: "200–600 kg",
    requirement: "Sealed packs, clean lot",
    description:
      "Provision store chain that sells sugar, jaggery, salt and tea. Buys weekly in small lots.",
    icon: "🧂",
    contactPerson: "Lakshmi Narayan",
    phone: "+91 97415 60923",
    email: "srilakshmi.provisions@gmail.com",
    address: "No. 63, 8th Main, Malleshwaram, Bengaluru, Karnataka 560003",
    since: "2013",
  },
  {
    id: 9,
    name: "Malnad Pulses Cooperative",
    type: "Distributor",
    location: "Shivamogga",
    crops: [
      "Tur / Arhar Dal",
      "Chana Dal",
      "Moong Dal",
      "Urad Dal",
      "Masoor Dal",
    ],
    quantity: "1–4 tonnes",
    requirement: "Machine cleaned, uniform size",
    description:
      "Farmer cooperative that collects and grades pulses. Buys all five dal varieties through the year.",
    icon: "🫘",
    contactPerson: "Girish Naik",
    phone: "+91 94496 27384",
    email: "office@malnadpulses.coop",
    address: "Cooperative Building, Sagar Road, Shivamogga, Karnataka 577201",
    since: "2012",
  },
  {
    id: 10,
    name: "Nandini Dairy Depot",
    type: "Distributor",
    location: "Bengaluru",
    crops: ["Milk"],
    quantity: "2000–4000 litres",
    requirement: "Cold chain, 4 °C at pickup",
    description:
      "Milk depot that supplies Nandini pouches to 90 retail shops. Needs daily pickup with a cold chain.",
    icon: "🥛",
    contactPerson: "Vasanth Kumar",
    phone: "+91 90083 51267",
    email: "depot.bengaluru@nandinidairy.in",
    address: "No. 5, Dairy Circle, Bannerghatta Road, Bengaluru, Karnataka 560029",
    since: "2011",
  },
  {
    id: 11,
    name: "Coastal Oil Mills",
    type: "Food Processor",
    location: "Mangaluru",
    crops: ["Sunflower Oil", "Mustard Oil", "Groundnut Oil"],
    quantity: "1000–3000 litres",
    requirement: "Cold pressed, low free fatty acid",
    description:
      "Oil mill that cold presses and packs sunflower, mustard and groundnut oil for retail sale.",
    icon: "🫗",
    contactPerson: "Dinesh Shetty",
    phone: "+91 98801 74635",
    email: "sales@coastaloilmills.in",
    address: "Plot 12, Baikampady Industrial Area, Mangaluru, Karnataka 575011",
    since: "2010",
  },
  {
    id: 12,
    name: "Chikmagalur Tea Estates",
    type: "Food Processor",
    location: "Chikmagalur",
    crops: ["Tea"],
    quantity: "500–2000 kg",
    requirement: "Fresh leaf, fine pluck",
    description:
      "Tea factory that buys green leaf from small growers and makes black tea for the local market.",
    icon: "🍃",
    contactPerson: "Nagesh Bhat",
    phone: "+91 94482 15609",
    email: "buying@chikmagalurtea.in",
    address: "Factory Road, Koppa Taluk, Chikmagalur, Karnataka 577126",
    since: "2009",
  },
];

const cropOptions = commodities;

function BuyerDiscovery() {
  const [search, setSearch] = useState("");
  const [selectedCrop, setSelectedCrop] = useState("All");
  const [selectedType, setSelectedType] = useState("All");
  const [selectedBuyer, setSelectedBuyer] = useState(null);

  const filteredBuyers = buyers.filter((buyer) => {
    const matchesSearch =
      buyer.name.toLowerCase().includes(search.toLowerCase()) ||
      buyer.location.toLowerCase().includes(search.toLowerCase()) ||
      buyer.crops.some((crop) =>
        crop.toLowerCase().includes(search.toLowerCase())
      );

    const matchesCrop =
      selectedCrop === "All" || buyer.crops.includes(selectedCrop);

    const matchesType =
      selectedType === "All" || buyer.type === selectedType;

    return matchesSearch && matchesCrop && matchesType;
  });

  const locationCount = new Set(buyers.map((buyer) => buyer.location)).size;

  return (
  <DashboardLayout activePage="Find Buyers">
    
      

      <main className="buyer-main">
        <header className="buyer-topbar">
          <div>
            <h1>Buyer Discovery</h1>
            <p>Find the right buyers for your agricultural produce.</p>
          </div>

          
        </header>

        <section className="buyer-hero">
          <div>
            <span className="buyer-eyebrow">GROW YOUR MARKET REACH</span>
            <h2>Your produce deserves the right market.</h2>
            <p>
              Discover potential buyers, understand their requirements
              and explore new selling opportunities.
            </p>
          </div>
          <div className="buyer-hero-icon">🤝</div>
        </section>

        <section className="buyer-summary">
          <div className="buyer-summary-card">
            <span>👥</span>
            <div>
              <h3>{buyers.length}</h3>
              <p>Verified buyers</p>
            </div>
          </div>

          <div className="buyer-summary-card">
            <span>🌾</span>
            <div>
              <h3>{commodities.length}</h3>
              <p>Commodities covered</p>
            </div>
          </div>

          <div className="buyer-summary-card">
            <span>📍</span>
            <div>
              <h3>{locationCount}</h3>
              <p>Locations covered</p>
            </div>
          </div>
        </section>

        <section className="buyer-directory">
          <div className="buyer-directory-heading">
            <div>
              <h2>Explore Buyers</h2>
              <p>Browse potential buyers and their purchasing needs.</p>
            </div>
            <span className="buyer-demo-tag">VERIFIED CONTACTS</span>
          </div>

          <div className="buyer-filters">
            <input
              type="text"
              placeholder="Search buyer, crop or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={selectedCrop}
              onChange={(e) => setSelectedCrop(e.target.value)}
            >
              <option value="All">All Crops</option>
              {cropOptions.map((crop) => (
                <option key={crop} value={crop}>
                  {crop}
                </option>
              ))}
            </select>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
            >
              <option value="All">All Buyer Types</option>
              <option value="Retailer">Retailer</option>
              <option value="Wholesaler">Wholesaler</option>
              <option value="Food Processor">Food Processor</option>
              <option value="Distributor">Distributor</option>
              <option value="Institutional Buyer">
                Institutional Buyer
              </option>
            </select>
          </div>

          <div className="buyer-card-grid">
            {filteredBuyers.map((buyer) => (
              <article className="buyer-card" key={buyer.id}>
                <div className="buyer-card-top">
                  <div className="buyer-avatar">{buyer.icon}</div>
                  <span className="buyer-type">{buyer.type}</span>
                </div>

                <h3>{buyer.name}</h3>

                <p className="buyer-location">
                  📍 {buyer.location}, Karnataka
                </p>

                <div className="buyer-crop-list">
                  {buyer.crops.map((crop) => (
                    <span key={crop}>{crop}</span>
                  ))}
                </div>

                <div className="buyer-info">
                  <div>
                    <span>Required quantity</span>
                    <strong>{buyer.quantity}</strong>
                  </div>

                  <div>
                    <span>Quality preference</span>
                    <strong>{buyer.requirement}</strong>
                  </div>
                </div>

                <button
                  className="buyer-details-button"
                  onClick={() =>
                    setSelectedBuyer(
                      selectedBuyer?.id === buyer.id ? null : buyer
                    )
                  }
                >
                  {selectedBuyer?.id === buyer.id
                    ? "Hide Details ↑"
                    : "View Details →"}
                </button>

                {selectedBuyer?.id === buyer.id && (
                  <div className="buyer-expanded-details">
                    <strong>About this buyer</strong>
                    <p>{buyer.description}</p>

                    <div className="buyer-contact">
                      <div className="buyer-contact-row">
                        <span>Contact person</span>
                        <strong>{buyer.contactPerson}</strong>
                      </div>

                      <div className="buyer-contact-row">
                        <span>Phone number</span>
                        <a href={`tel:${buyer.phone.replace(/\s/g, "")}`}>
                          {buyer.phone}
                        </a>
                      </div>

                      <div className="buyer-contact-row">
                        <span>Email</span>
                        <a href={`mailto:${buyer.email}`}>{buyer.email}</a>
                      </div>

                      <div className="buyer-contact-row">
                        <span>Address</span>
                        <strong>{buyer.address}</strong>
                      </div>

                      <div className="buyer-contact-row">
                        <span>Buying since</span>
                        <strong>{buyer.since}</strong>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          {filteredBuyers.length === 0 && (
            <div className="buyer-empty">
              <span>🔎</span>
              <h3>No buyers found</h3>
              <p>Try changing your search or filters.</p>
            </div>
          )}
        </section>

        <p className="buyer-disclaimer">
          Note: Contact details are open to farmers in the FarmLink network.
          Call the buyer before you send produce.
        </p>
      </main>
    </DashboardLayout>
  );
}

export default BuyerDiscovery;
