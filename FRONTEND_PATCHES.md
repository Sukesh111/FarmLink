# Frontend patch list

Data-access changes only. No redesign, no component rewrite, no existing CSS edit.

## New files

| File | Why |
| --- | --- |
| `src/api/client.js` | `fetch` wrapper + endpoint helpers (`api.latestPrices`, `api.dashboardSummary`, `api.meta`, `api.chat`, ...) |
| `src/api/useApi.js` | small `{ data, loading, error, reload }` hook |
| `src/components/ChatWidget.jsx` | price assistant chat (Kannada first) |
| `src/components/ChatWidget.css` | styles scoped to `.fl-chat` |
| `src/components/TranslateWidget.jsx` | Google Website Translator |
| `src/components/TranslateWidget.css` | styles scoped to `.fl-translate` |

## Edited files

### `vite.config.js`
Added a dev proxy so the browser calls `/api` on the same origin:

```js
server: { proxy: { '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true } } }
```

### `src/App.jsx`
Adds two imports and two elements after `<Routes>`:

```jsx
import ChatWidget from "./components/ChatWidget";
import TranslateWidget from "./components/TranslateWidget";
...
<TranslateWidget />
<ChatWidget />
```

### `src/pages/MarketPrices.jsx` (the only page that showed price data)

Removed:

```js
const marketData = [ ...6 hardcoded APMC rows... ];
```

Added:

```js
import { api } from "../api/client";
import { useApi } from "../api/useApi";

const latest = useApi(() => api.latestPrices(), []);
const summary = useApi(() => api.dashboardSummary(), []);
const meta = useApi(() => api.meta(), []);
```

| Same JSX element | New data source |
| --- | --- |
| Stat card 1 | `counts.sources` (6) + source names from `/api/prices/latest` |
| Stat card 2 | `counts.commodities` (19) + window start/end |
| Stat card 3 | `counts.dailyPrices` (2850) + `counts.dates` (25) |
| Table rows | `latest.data.rows` (19 commodities) |
| Crop column | `item.commodity` |
| Market column | `item.cheapestSourceLabel` + small text "cheapest source" |
| Price column | `₹{cheapestPrice} / {unit}` |
| Price change column | `item.changeDisplay` with `up` / `down` class (25-day Govt move) |
| Last column | `item.spreadDisplay` badge (uses existing `market-demand medium` class) |
| Filter dropdown | built from API commodities |
| Insight card | `summary.data.onionMove`, `summary.data.cheapestBasket` |
| Disclaimer | `meta.data.disclaimer` + `generatedNote` |
| Loading / error | existing `market-empty` paragraph |

Two header labels changed so the numbers stay correct: `Price / Quintal` → `Price / Unit`, `Demand` → `Spread`. No CSS file changed; the table still uses `market-table`, `market-price`, `market-change`, `market-demand` as before.

## Not changed

`Home.jsx`, `Home.css`, `FarmerDashboard.*`, `MyCrops.*`, `Orders.*`, `BuyerDiscovery.*`, `ConsumerDashboard.*`, `FarmerLogin.jsx`, `ConsumerLogin.jsx`, `RoleLogin.*`, `DashboardLayout.*`, `ProductDetails.*`, `index.css`, `styles/global.css`, `src/components/Navbar.jsx`.
