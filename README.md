# FarmLink

Commodity price dashboard for Karnataka farmers and buyers.

- **Frontend:** React + Vite (`/src`) — same components, layout and CSS as before.
- **Backend:** Node.js + Express + MongoDB (`/server`) — all price data, dashboard maths, the chatbot and the seed live here.

The frontend no longer holds price data. It calls the API instead.

---

## 1. What moved to the backend

| Before (Excel workbook) | Now (MongoDB + API) |
| --- | --- |
| `Dashboard` sheet formulas | `server/src/services/dashboardService.js` (aggregation pipelines) |
| `Daily Prices` sheet (475 rows) | `daily_prices` collection (2,850 price points) |
| `IndexGrid` / `IndexCommodity` named ranges | `index_grid` collection |
| Source list and units | `sources`, `commodities` collections |
| "Generated 20 Sep 2026" note, disclaimer, anchors | `dashboard_meta` collection |
| — | `chat_sessions` collection (chat history) |

Collections: `commodities`, `sources`, `daily_prices`, `dashboard_meta`, `index_grid`, `chat_sessions`.

`daily_prices` shape: `{ date: "YYYY-MM-DD", commodity, commodityId, unit, sourceKey, sourceId, price, isModelled }`.
`isModelled` is `false` only for verified Government benchmark points (19 Sep 2026 for all 19 items, 26 Aug 2026 for onion/tomato/potato). Every app and local-store price is modelled.

---

## 2. MongoDB

Use a local MongoDB or MongoDB Atlas. Put the connection string in `server/.env`:

```
MONGODB_URI=mongodb://127.0.0.1:27017/farmlink
```

If `MONGODB_URI` is empty, the server starts an **in-memory MongoDB** (mongodb-memory-server) and seeds it on start. That is for local development only: data is lost when the server stops. This machine has no MongoDB installed, so the in-memory mode is the default here.

---

## 3. Seed the data

```bash
cd server
npm install
npm run seed      # idempotent upsert from the workbook
npm run verify    # compares MongoDB values with the Excel dashboard
```

Seed source, in order:

1. `server/data/data.xlsx` if the workbook is there (parsed with SheetJS; formulas are not evaluated — missing app prices are recomputed from the IndexGrid, missing Govt values are interpolated between the two anchors);
2. otherwise `server/data/workbook-snapshot.md`, the extracted sheets (`Dashboard`, `Daily Prices`, `Assumptions`, `Source Snapshots`, `Checks`, `Read Me`) supplied in this task.

Set `SEED_FILE=/path/to/data.xlsx` in `.env` to point at another file.

`npm run seed` results: 19 commodities, 6 sources, 2,850 daily prices, window 2026-08-26 → 2026-09-19.

`npm run verify` prints a PASS/FAIL table. Current result: **all 40 checks PASS**, including:

- Onion 25-day move `+42.2%`, final ₹53.86/kg
- Cheapest source overall: JioMart
- Onion gap 19 Sep: ₹28.00
- Cheapest basket (25-day avg): ₹1796.54 (displayed ₹1797)
- 19-item basket totals per source: 1969.70 / 1796.54 / 1992.11 / 1911.98 / 1886.20 / 1843.65
- All 228 anchor values on 26 Aug and 19 Sep match the workbook exactly

---

## 4. Environment variables (`server/.env`)

Copy `server/.env.example` to `server/.env`.

| Variable | Meaning |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (empty = in-memory dev DB) |
| `PORT` | API port, default 5000 |
| `CORS_ORIGINS` | Allowed browser origins, comma separated |
| `NVIDIA_NIM_API_KEY` | Key for the chatbot. Server-side only |
| `NVIDIA_NIM_MODEL` | Main model, default `moonshotai/kimi-k3.1-pro` |
| `NVIDIA_NIM_FALLBACK_MODELS` | Comma list, tried when the main model is overloaded |
| `NVIDIA_NIM_MAX_TOKENS`, `NVIDIA_NIM_TEMPERATURE`, `NVIDIA_NIM_TIMEOUT_MS` | Generation settings |
| `GOOGLE_TRANSLATE_API_KEY` | Optional. Not needed for the website translator widget |
| `CHAT_HISTORY_LIMIT`, `CHAT_RATE_WINDOW_MS`, `CHAT_RATE_MAX` | Chat history length and rate limit |

`server/.env` is git-ignored.

---

## 5. Run

```bash
# terminal 1
cd server
npm run dev          # http://127.0.0.1:5000

# terminal 2
npm run dev          # http://127.0.0.1:5173 (Vite proxies /api to :5000)
```

Production build of the frontend: `npm run build`.

---

## 6. API

Base URL `http://127.0.0.1:5000`.

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/api/dashboard/summary` | onion move, cheapest source, onion gap, cheapest basket, disclaimer |
| GET | `/api/dashboard/averages` | 25-day averages per commodity and source + cheapest source |
| GET | `/api/dashboard/basket-totals` | 19-item basket total per source |
| GET | `/api/dashboard/onion-move`, `/api/dashboard/onion-gap?date=` | single cards |
| GET | `/api/prices/daily?commodity=&from=&to=&source=` | daily series |
| GET | `/api/prices/latest?date=2026-09-19` | snapshot for one date + 25-day move + spread |
| GET | `/api/commodities` | commodities, units, anchors, index multipliers |
| GET | `/api/sources` | the six sources |
| GET | `/api/meta` | window, anchors, counts, disclaimer, methodology |
| POST | `/api/chat` | `{ message, sessionId?, language? }` → `{ reply, sessionId, model }` |
| GET | `/api/health` | service status |

### Number and text conventions

- Prices are stored and returned as numbers rounded to 2 decimals, like the sheet.
- Money strings that the sheet shows as text are also returned, so the frontend does not format them: `gapDisplay: "₹28.00"`, `totalDisplay: "₹1797"`, `changeDisplay: "+42.2%"`, `display: "+42.2% (₹53.86/kg)"`.
- The 25-day averages use `ROUND(AVERAGEIF(...),2)`; the basket total sums those rounded averages, exactly like the sheet.
- Cheapest source never includes `Govt Avg Retail` (same as the sheet).
- Units are stored per commodity: `litre` for Milk and the three oils, `kg` for everything else.

---

## 7. Chatbot (NVIDIA NIM)

`POST /api/chat` proxies to `https://integrate.api.nvidia.com/v1/chat/completions`. The key never reaches the browser.

- Default replies are in Kannada; English when the user writes in English or the language setting is `en`.
- Before each call the route fetches the real dashboard summary, 25-day averages and latest snapshot from MongoDB and puts them in the system prompt. The model is told never to invent prices.
- If the main model answers 503 (overloaded), gives an empty reply or times out, the fallback models are tried in order.
- History is kept per `sessionId` in `chat_sessions` (in-memory if the DB is not ready), last 12 messages are sent.
- Rate limit: 15 messages per minute per IP (`CHAT_RATE_MAX`).
- The model is configurable: `NVIDIA_NIM_MODEL`.

UI: `src/components/ChatWidget.jsx` + `ChatWidget.css` — floating Kannada-first button, language switch (ಕನ್ನಡ / EN), suggestion chips, typing dots. Mounted once in `App.jsx`.

---

## 8. Page translation

The Google Translate gadget is no longer used. It translated the page in place and kept the old translated nodes, so one page could show two languages at the same time (Kannada with some Hindi words left over).

How it works now:

- `src/components/TranslateWidget.jsx` is our own `<select>`, Kannada first: `kn, hi, ta, te, ml, bn, mr, gu, en`. The choice is saved in `localStorage` (`farmlink_site_language`).
- `src/i18n/pageTranslator.js` walks the text nodes of the page, keeps the English source of each node, asks `/api/translate` for the target language and writes the answer into the node. A `MutationObserver` repeats this for nodes that React renders later.
- `POST /api/translate` (`server/src/routes/translate.js`) calls the Google translate text endpoint from the server, so no key is in the browser, and caches every string in memory. The browser also caches the answers per language in `localStorage`.
- A page therefore always shows one language. Text inside `.notranslate` / `translate="no"` (chat widget, language pill) is left alone. Styles are scoped to `.fl-translate`.

The widget sits in a fixed pill at the bottom-left. It is a site-wide dock rather than an item inside each navbar, because the app has four different headers (Home, login pages, farmer dashboard, consumer dashboard) and one dock keeps the layout of all of them unchanged.

---

## 9. Frontend changes (patch list)

Only data access changed. Full list in [`FRONTEND_PATCHES.md`](./FRONTEND_PATCHES.md).

- `src/api/client.js`, `src/api/useApi.js` — new fetch layer.
- `src/pages/MarketPrices.jsx` — static `marketData` replaced by `GET /api/prices/latest`, `/api/dashboard/summary`, `/api/meta`. Same table classes and CSS. Two table headers say `Price / Unit` and `Spread` because the data is per kg/litre and has no demand field. Stat cards show counts from the API.
- Each crop row now opens a price comparison: the price at all six sources on the latest day, cheapest first, with the gap to the cheapest. This is the same comparison the workbook makes in the `Daily Prices` columns (Govt Avg Retail, Swiggy Instamart, JioMart, Zepto, BigBasket, Local Stores, Cheapest Source, Spread). The market insight block and the note under it were removed.
- `src/pages/FarmerDashboard.jsx` — the `Explore Market Prices` control is a router link to `/market-prices` (it was a `<button>` with no handler).
- `vite.config.js` — `/api` proxy to `:5000`.
- `src/App.jsx` — mounts the chat and translator widgets.
- `src/components/ChatWidget.*`, `TranslateWidget.*` — new files; `src/i18n/pageTranslator.js` — page translator.
- `src/pages/ConsumerDashboard.jsx` — all 19 workbook commodities, each card shows the cheapest of the six market prices of the latest date from `GET /api/prices/latest` (workbook value as fallback). The Nandini toned milk card is the 500 ml pouch at ₹27, the KMF price of 1 Nov 2026 (₹54 per litre). Product photos for the new items are in `public/products/`.

No other page was touched: Farmer Dashboard, My Crops, Orders, Buyer Discovery and the login pages still use their own demo data.

---

## 10. Known limits

- The in-memory database is a dev fallback; set `MONGODB_URI` for anything real.
- NIM capacity is shared, so a reply can take 20-90 seconds when the queue is busy. The UI shows a typing indicator and a friendly busy message after all models fail.
- The workbook formulas are not evaluated by SheetJS. Anchor and app prices are read from the sheet values, or recomputed from the IndexGrid when values are missing.
