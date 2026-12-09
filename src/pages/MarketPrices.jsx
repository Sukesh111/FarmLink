import React, { useId, useMemo, useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import "./MarketPrices.css";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../api/useApi";

// Prices now come from the FarmLink API (Express + MongoDB).
// The table keeps the same columns, classes and layout as before.

const money = (value) =>
  value === null || value === undefined ? "—" : `₹${Number(value).toFixed(2)}`;

// The market sources used for the cheapest-price pick (govt is a benchmark).
const MARKET_KEYS = ["swiggy", "jiomart", "zepto", "bigbasket", "local"];

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** "2026-09-19" -> "19 Sep 2026" */
function formatDay(value) {
  if (!value) return "—";
  const [year, month, day] = String(value).slice(0, 10).split("-");
  const name = MONTHS[Number(month) - 1];
  if (!year || !name || !day) return String(value).slice(0, 10);
  return `${Number(day)} ${name} ${year}`;
}

/** Interactive line chart of one price per day, with the govt price beside it. */
function PriceTrend({ points, unit, pickedDate, onPickDate }) {
  const width = 900;
  const height = 240;
  const padX = 52;
  const padY = 32;

  const [hover, setHover] = useState(null);
  const gradientId = `trend-${useId().replace(/:/g, "")}`;

  if (points.length < 2) {
    return <p className="market-empty">Not enough days to draw a trend.</p>;
  }

  const prices = points.map((point) => point.price);
  const govtPrices = points
    .map((point) => point.govtPrice)
    .filter((price) => price != null);
  const allPrices = prices.concat(govtPrices);
  const min = Math.min(...allPrices);
  const max = Math.max(...allPrices);
  const span = max - min || 1;
  const mid = (min + max) / 2;

  const x = (index) => padX + (index * (width - padX * 2)) / (points.length - 1);
  const y = (price) =>
    height - padY - ((price - min) / span) * (height - padY * 2);
  const step = (width - padX * 2) / (points.length - 1);

  const line = points.map((point, index) => `${x(index)},${y(point.price)}`).join(" ");
  const area = `${padX},${height - padY} ${line} ${width - padX},${height - padY}`;
  const first = points[0];
  const last = points[points.length - 1];

  // Govt price as dashed segments (it can be missing on some days).
  const govtSegments = [];
  let current = [];
  points.forEach((point, index) => {
    if (point.govtPrice == null) {
      if (current.length > 1) govtSegments.push(current);
      current = [];
    } else {
      current.push(`${x(index)},${y(point.govtPrice)}`);
    }
  });
  if (current.length > 1) govtSegments.push(current);

  const active =
    hover != null
      ? hover
      : points.findIndex((point) => point.date === pickedDate);
  const activePoint = active >= 0 ? points[active] : null;

  return (
    <figure className="market-trend">
      <div className="market-trend-chart">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Daily price trend. Hover or tap a point for details."
        >
          <defs>
            <linearGradient id={`${gradientId}-stroke`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="45%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id={`${gradientId}-area`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(14, 165, 233, 0.38)" />
              <stop offset="55%" stopColor="rgba(34, 197, 94, 0.22)" />
              <stop offset="100%" stopColor="rgba(34, 197, 94, 0.02)" />
            </linearGradient>
          </defs>

          {[max, mid, min].map((value) => (
            <g key={value}>
              <line
                x1={padX}
                y1={y(value)}
                x2={width - padX}
                y2={y(value)}
                className="market-trend-grid"
              />
              <text x={padX - 10} y={y(value) + 4} className="market-trend-y-label">
                ₹{value.toFixed(0)}
              </text>
            </g>
          ))}

          <polygon points={area} fill={`url(#${gradientId}-area)`} />
          <polyline
            points={line}
            className="market-trend-line"
            stroke={`url(#${gradientId}-stroke)`}
          />

          {govtSegments.map((segment, index) => (
            <polyline
              key={`govt-${index}`}
              points={segment.join(" ")}
              className="market-trend-govt"
            />
          ))}

          {points.map((point, index) => (
            <circle
              key={point.date}
              cx={x(index)}
              cy={y(point.price)}
              r={index === active ? 6 : 3}
              className={`market-trend-dot ${index === active ? "active" : ""}`}
            />
          ))}

          {activePoint && (
            <line
              x1={x(active)}
              y1={padY - 8}
              x2={x(active)}
              y2={height - padY}
              className="market-trend-guide"
            />
          )}

          {points.map((point, index) => (
            <rect
              key={`hit-${point.date}`}
              x={x(index) - step / 2}
              y={0}
              width={step}
              height={height}
              className="market-trend-hit"
              onMouseEnter={() => setHover(index)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onPickDate?.(point.date)}
            />
          ))}

          <text x={padX} y={height - 8} className="market-trend-label">
            {formatDay(first.date)} – {formatDay(last.date)} · ₹ per {unit}
          </text>
        </svg>

        {activePoint && (
          <div
            className="market-trend-tip"
            style={{
              left: `${Math.min(88, Math.max(12, (x(active) / width) * 100))}%`,
              top: `${Math.max(4, (y(activePoint.price) / height) * 100)}%`,
            }}
          >
            <span className="market-trend-tip-date">{formatDay(activePoint.date)}</span>
            <strong>{money(activePoint.price)}</strong>
            {activePoint.sourceLabel && <em>{activePoint.sourceLabel}</em>}
            {activePoint.govtPrice != null && (
              <small>Govt ₹{activePoint.govtPrice.toFixed(2)}</small>
            )}
          </div>
        )}
      </div>

      <div className="market-trend-legend">
        <span><i className="legend-market" /> Cheapest market</span>
        <span><i className="legend-govt" /> Govt avg retail</span>
        <span className="market-trend-hint">Hover or tap a day. Click to mark it.</span>
      </div>

      <figcaption>
        Cheapest market price per {unit} on each of the {points.length} days.
      </figcaption>
    </figure>
  );
}

function MarketPrices() {
  const [search, setSearch] = useState("");
  const [selectedCrop, setSelectedCrop] = useState("All");
  const [selectedDate, setSelectedDate] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [pickedDay, setPickedDay] = useState(null);

  const history = useApi(() => api.dailyPrices(), []);
  const latest = useApi(
    () => api.latestPrices(selectedDate || undefined),
    [selectedDate]
  );
  const summary = useApi(() => api.dashboardSummary(), []);
  const meta = useApi(() => api.meta(), []);

  const rows = latest.data?.rows ?? [];
  const counts = meta.data?.counts ?? {};
  const sources = latest.data?.sources ?? [];

  const filteredData = useMemo(
    () =>
      rows.filter((item) => {
        const matchesSearch =
          item.commodity.toLowerCase().includes(search.toLowerCase()) ||
          item.cheapestSourceLabel.toLowerCase().includes(search.toLowerCase());

        const matchesCrop =
          selectedCrop === "All" || item.commodity === selectedCrop;

        return matchesSearch && matchesCrop;
      }),
    [rows, search, selectedCrop]
  );

  const sourceNames =
    meta.data?.sourceCount && latest.data?.sources
      ? latest.data.sources.map((source) => source.displayName).join(", ")
      : "Loading sources";

  const summaryData = summary.data;

  // Every date in the workbook, newest first.
  const dateOptions = useMemo(
    () => (history.data?.days ?? []).map((day) => day.date).reverse(),
    [history.data]
  );

  const sourceLabel = (key) =>
    sources.find((source) => source.key === key)?.displayName || key;

  // All 25 days of one commodity: cheapest market price and the govt price.
  const seriesFor = (commodity) =>
    (history.data?.days ?? [])
      .map((day) => {
        const entries = day.commodities.filter(
          (row) => row.commodity === commodity
        );
        const market = entries
          .filter((row) => MARKET_KEYS.includes(row.sourceKey))
          .sort((a, b) => a.price - b.price);
        const govt = entries.find((row) => row.sourceKey === "govt");

        return {
          date: day.date,
          price: market[0] ? market[0].price : null,
          sourceLabel: market[0] ? sourceLabel(market[0].sourceKey) : null,
          govtPrice: govt ? govt.price : null,
        };
      })
      .filter((point) => point.price != null)
      // Oldest day first, so the chart reads left to right like a calendar.
      .sort((a, b) => a.date.localeCompare(b.date));

  // Same comparison the workbook makes in the Daily Prices sheet: for one
  // commodity, list the price at every source and show the gap to the cheapest.
  const comparisonFor = (item) =>
    sources
      .filter((source) => item.prices?.[source.key] != null)
      .map((source) => ({
        key: source.key,
        label: source.displayName,
        isGovt: source.isGovt,
        price: item.prices[source.key],
        diff: item.prices[source.key] - item.cheapestPrice,
        isCheapest: source.key === item.cheapestSource,
      }))
      .sort((a, b) => a.price - b.price);

  return (
    <DashboardLayout activePage="Market Prices">
      <main className="market-main">
        <header className="market-topbar">
          <div>
            <h1>Market Intelligence</h1>
            <p>Understand prices. Compare markets. Make informed decisions.</p>
          </div>

          <Link to="/farmer-dashboard" className="market-back-link">
            ← Dashboard
          </Link>
        </header>

        <section className="market-welcome">
          <div>
            <span className="market-eyebrow">MARKET OVERVIEW</span>
            <h2>Know your market before you sell.</h2>
            <p>
              Explore crop prices across nearby markets and identify
              promising selling opportunities.
            </p>
          </div>
          <div className="market-welcome-icon">📈</div>
        </section>

        <section className="market-stat-grid">
          <article className="market-stat-card">
            <span>📍</span>
            <p>Sources tracked</p>
            <h3>{counts.sources ?? "—"}</h3>
            <small>{sourceNames}</small>
          </article>

          <article className="market-stat-card">
            <span>🌾</span>
            <p>Commodities monitored</p>
            <h3>{counts.commodities ?? "—"}</h3>
            <small>
              {summaryData?.windowStart ?? "—"} to {summaryData?.windowEnd ?? "—"}
            </small>
          </article>

          <article className="market-stat-card">
            <span>📊</span>
            <p>Price entries</p>
            <h3>{counts.dailyPrices ?? "—"}</h3>
            <small>Across {counts.dates ?? 0} days</small>
          </article>
        </section>

        <section className="market-list-section">
          <div className="market-section-heading">
            <div>
              <h2>Daily Market Prices</h2>
              <p>
                Cheapest source per commodity on{" "}
                {formatDay(latest.data?.date)}. Pick any date to see that
                day, and open a crop for its full price history.
              </p>
            </div>
            <span className="market-demo-tag">MODELLED DATA</span>
          </div>

          <div className="market-filters">
            <input
              type="text"
              placeholder="Search crop or source..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={selectedCrop}
              onChange={(e) => setSelectedCrop(e.target.value)}
            >
              <option value="All">All Crops</option>
              {rows.map((item) => (
                <option key={item.commodity} value={item.commodity}>
                  {item.commodity}
                </option>
              ))}
            </select>

            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Price date"
            >
              <option value="">
                Latest day ({formatDay(dateOptions[0])})
              </option>
              {dateOptions.map((date) => (
                <option key={date} value={date}>
                  {formatDay(date)}
                </option>
              ))}
            </select>
          </div>

          <div className="market-table-wrapper">
            <table className="market-table">
              <thead>
                <tr>
                  <th>Crop</th>
                  <th>Market</th>
                  <th>Price / Unit</th>
                  <th>Price Change</th>
                  <th>Spread</th>
                </tr>
              </thead>

              <tbody>
                {filteredData.map((item) => {
                  const isOpen = expanded === item.commodity;
                  return (
                    <React.Fragment key={item.commodity}>
                      <tr className={isOpen ? "market-row-open" : ""}>
                        <td>
                          <button
                            type="button"
                            className="market-crop-toggle"
                            onClick={() =>
                              setExpanded(isOpen ? null : item.commodity)
                            }
                            aria-expanded={isOpen}
                          >
                            <strong>{item.commodity}</strong>
                            <span className="market-crop-caret">
                              {isOpen ? "▲" : "▾"}
                            </span>
                          </button>
                        </td>
                        <td>
                          <div>{item.cheapestSourceLabel}</div>
                          <small>cheapest source</small>
                        </td>
                        <td className="market-price">
                          {money(item.cheapestPrice)} / {item.unit}
                        </td>
                        <td>
                          {item.changeDisplay ? (
                            <span
                              className={`market-change ${
                                (item.changePct ?? 0) >= 0 ? "up" : "down"
                              }`}
                            >
                              {(item.changePct ?? 0) >= 0 ? "↑" : "↓"}{" "}
                              {item.changeDisplay}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <span className="market-demand medium">
                            {item.spreadDisplay}
                          </span>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="market-compare-row">
                          <td colSpan={5}>
                            <div className="market-compare">
                              <div className="market-compare-head">
                                <strong>Price comparison</strong>
                                <small>
                                  All sources for {item.commodity} on{" "}
                                  {formatDay(latest.data?.date)} (₹ per{" "}
                                  {item.unit})
                                </small>
                              </div>

                              <div className="market-compare-grid">
                                {comparisonFor(item).map((entry) => (
                                  <div
                                    key={entry.key}
                                    className={`market-compare-item ${
                                      entry.isCheapest ? "best" : ""
                                    }`}
                                  >
                                    <span className="market-compare-name">
                                      {entry.label}
                                      {entry.isGovt && (
                                        <em className="market-compare-tag">
                                          Govt benchmark
                                        </em>
                                      )}
                                    </span>
                                    <strong className="market-compare-price">
                                      {money(entry.price)}
                                    </strong>
                                    <span className="market-compare-diff">
                                      {entry.isCheapest
                                        ? "Cheapest here"
                                        : entry.diff < 0.005
                                        ? "Same as cheapest"
                                        : `+${money(entry.diff)} vs cheapest`}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <p className="market-compare-foot">
                                Spread across the {sources.length} sources:{" "}
                                {item.spreadDisplay} per {item.unit}. Difference
                                between the cheapest and the costliest market.
                              </p>

                              <div className="market-history">
                                <div className="market-history-head">
                                  <strong>
                                    {item.commodity}: every day in the window
                                  </strong>
                                  <small>
                                    {dateOptions.length} days, ₹ per {item.unit}
                                  </small>
                                </div>

                                <PriceTrend
                                  key={item.commodity}
                                  points={seriesFor(item.commodity)}
                                  unit={item.unit}
                                  pickedDate={pickedDay}
                                  onPickDate={setPickedDay}
                                />

                                <div className="market-history-table-wrap">
                                  <table className="market-history-table">
                                    <thead>
                                      <tr>
                                        <th>Date</th>
                                        <th>Cheapest source</th>
                                        <th>Cheapest price</th>
                                        <th>Govt avg retail</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {seriesFor(item.commodity)
                                        .slice()
                                        .reverse()
                                        .map((point) => (
                                          <tr
                                            key={point.date}
                                            className={
                                              point.date ===
                                              (pickedDay || latest.data?.date)
                                                ? "market-history-selected"
                                                : ""
                                            }
                                          >
                                            <td>{formatDay(point.date)}</td>
                                            <td>{point.sourceLabel}</td>
                                            <td>{money(point.price)}</td>
                                            <td>{money(point.govtPrice)}</td>
                                          </tr>
                                        ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>

            {latest.loading && (
              <p className="market-empty">Loading prices from the API...</p>
            )}

            {!latest.loading && latest.error && (
              <p className="market-empty">
                Could not load prices: {latest.error}. Start the backend with
                <code> npm run dev</code> inside <code>server/</code>.
              </p>
            )}

            {!latest.loading && !latest.error && filteredData.length === 0 && (
              <p className="market-empty">
                No matching market prices found.
              </p>
            )}
          </div>
        </section>
      </main>
    </DashboardLayout>
  );
}

export default MarketPrices;
