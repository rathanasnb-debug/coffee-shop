# Coffee Shop — Pre-Order, Barista KDS & Owner Console

Group 12's coffee shop system: one app that connects **customers**, **baristas** and the **shop owner**.

| Role | What they can do |
| --- | --- |
| **Customer** | Browse the menu with search, category filters and price sorting · choose size, milk, sweetness, ice and toppings · store pick-up or delivery (saved spots, GPS) · promo codes and loyalty points (+10 pts per $1, 100 pts = $2 off) · pay with a Bakong **KHQR** code · watch the order move from *Placed → Making → Ready* live · order history and one-tap reorder |
| **Barista** | Live kitchen display (KDS), oldest order first · *Start Making → Mark Ready → Complete Handover* · late orders highlighted · new-order sound · mark items Sold Out |
| **Owner / Admin** | Money in, money out and net profit (today and this month) · 7-day chart, top sellers, sales by category · log expenses · menu CRUD · users & staff (create baristas/admins, edit points, suspend) · stock levels with automatic deduction and low-stock alerts · restock (logged as an expense) · promo codes with expiry dates · system blueprint |

The whole UI is bilingual (English / ខ្មែរ) and works on phones.

## Tech stack

- **Frontend:** React 19 + Vite, Tailwind CSS, `lucide-react` icons, `qrcode.react` for the KHQR image (`frontend/`)
- **Backend:** Node.js, Express, Prisma (SQLite for development), JWT auth, WebSockets via `ws` (`backend/`)

## Run it

Requires Node.js 18+.

**1. Backend** (API + WebSocket on port 4000)

```bash
cd backend
npm install
cp .env.example .env      # then set JWT_SECRET to a long random string
npm run setup             # creates the database and loads sample data
npm run dev
```

**2. Frontend**, in a second terminal. Pick one:

```bash
cd frontend
npm install
npm run dev               # development: open http://localhost:5173 (hot reload)
# or
npm run build             # production build into frontend/dist, served by the backend
```

- **While developing**, open **http://localhost:5173**. Vite forwards `/api` and `/ws` to the backend on port 4000, so keep both running.
- **After `npm run build`**, open **http://localhost:4000**. The backend serves `frontend/dist`, so only the backend needs to run. Rebuild after changing frontend code.
- To host the frontend somewhere else, build with `VITE_API_ORIGIN=https://your-api.example.com npm run build`.

### Install on a phone

The customer storefront is an installable Progressive Web App. Deploy it over HTTPS, open the site on the phone, then choose **Install app** in Chrome/Android or **Share → Add to Home Screen** in Safari/iPhone. The installed app opens at `/shop`; sign in to place orders or access an account.

### Demo accounts

New customers can create a free account from the **Sign Up** tab. Existing seeded demo accounts can sign in with password `123456`:

| Role | Login |
| --- | --- |
| Customer | `alex@roast.co` |
| Barista | `barista@roast.co` |
| Owner/Admin | `admin@roast.co` |

Tip: open the customer and the barista in two browser windows to watch orders arrive in real time.

`npm run db:reset` (or **Reset Demo Data** in the owner console) restores the sample data.

## How payment works

1. At checkout the server re-prices the bag from the database (client prices are ignored), validates the promo code and points, and creates a **pending** order.
2. It returns an order-specific EMVCo/KHQR payload with the amount, bill number, and CRC16. When `BAKONG_KHQR_TEMPLATE_BASE64` is configured, the server uses the merchant account data from that static KHQR template; otherwise it uses `BAKONG_MERCHANT_ID`. Set `BAKONG_KHQR_STATIC=true` to display the uploaded static QR exactly unchanged. The default dynamic mode updates amount and bill details and uses the MD5 to identify the transaction.
3. The order is marked **paid** by one of:
   - `POST /api/payments/khqr/webhook` with header `x-webhook-secret: $BAKONG_WEBHOOK_SECRET` and body `{ "md5": "…" }` (for a payment gateway),
   - the pay screen's polling, which asks the Bakong Open API (`check_transaction_by_md5`) when `BAKONG_API_TOKEN` is set,
   - the **Simulate Instant Scan** button (only when `DEMO_MODE=true`).
4. On payment: points are added (and redeemed points removed), ingredients and cups are deducted from stock, and the order appears on the barista screen. Unpaid orders never reach the barista.

> The Bakong API check is written to Bakong's published API but has not been tested against a live merchant account. Before a real launch, register the merchant account, confirm the KHQR payload with a banking app, and set `DEMO_MODE=false`.

## API overview

| Method | Path | Who |
| --- | --- | --- |
| GET | `/api/config` | public: option groups, fees, demo flag |
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/auth/me` | signed in |
| GET | `/api/menu` | public |
| POST / PATCH / DELETE | `/api/menu[/:id]` | admin (barista: Sold Out only) |
| POST | `/api/promos/validate` | signed in |
| POST | `/api/orders/quote`, `/api/orders/checkout`, `/api/orders/:id/cancel` | customer |
| GET | `/api/orders` | customer: own paid orders · staff: live board |
| PATCH | `/api/orders/:id/status` | barista, admin (forward steps only) |
| GET | `/api/payments/khqr/:md5` | order owner |
| POST | `/api/payments/khqr/:md5/simulate` | order owner, demo mode |
| POST | `/api/payments/khqr/webhook` | payment gateway (shared secret) |
| GET | `/api/admin/dashboard` | admin |
| CRUD | `/api/admin/users`, `/inventory`, `/expenses`, `/promos` | admin |
| POST | `/api/admin/inventory/:id/restock`, `/api/admin/reset` | admin |
| WS | `/ws?token=…` | signed in: order events go to staff and the order's customer only |

## Project layout

```
backend/
  prisma/schema.prisma      User, Product, Order, PromoCode, InventoryItem, Expense
  prisma/seed.js            sample data (use --reset to wipe first)
  src/server.js             Express app, serves frontend/dist, WebSocket
  src/routes/               auth, menu, orders + payments, admin
  src/lib/catalog.js        drink options, pricing and stock-usage rules
  src/lib/khqr.js           KHQR payload + CRC16, optional Bakong check
  src/lib/orders.js         mark-paid transaction (points, stock, events)
frontend/                   React + Vite app
  vite.config.js            dev server on 5173, proxies /api and /ws to :4000
  src/main.jsx, App.jsx     boot and routing by role
  src/context/AppContext.jsx  signed-in user, language, toasts, confirm dialog, live socket
  src/lib/                  api client + WebSocket, i18n (English / Khmer), pricing, formatting
  src/components/           Modal and shared UI pieces
  src/views/customer/       storefront, bag & checkout, product options, KHQR pay, order history
  src/views/BaristaApp.jsx  kitchen display
  src/views/admin/          overview, menu CRUD, users, stock & promos, blueprint
```
