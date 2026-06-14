# TradeSim — Live Market Trading Simulation Platform

A virtual stock trading simulator built with the **React + Node.js + Express + MySQL** stack.
Users start with virtual cash, search live NSE stocks, buy/sell at real-time prices, and track
their portfolio P&L, holdings, and a personal watchlist.

> This is a modern rebuild of the original PHP/MySQL version, keeping the same features and
> MySQL database while moving the frontend to React and the backend to a Node + Express REST API.

## Tech Stack

| Layer     | Technology                          |
| --------- | ----------------------------------- |
| Frontend  | React (Vite), React Router, Recharts |
| Backend   | Node.js, Express                    |
| Database  | MySQL (`mysql2`)                    |
| Live data | Yahoo Finance / NSE public APIs     |

## Features

**Trading**
- Live NSE stock prices (Yahoo Finance; optional Upstox for true real-time + real order book)
- Live search with instant suggestions (type "ADANI" → see all matches)
- Stock page: intraday area chart, OHLC + volume, 5-level market depth with buy/sell pressure bar, auto-refreshing price
- Virtual buy / sell with balance and average-price handling
- Holdings page with live P&L per position
- Personal watchlist (add / remove)
- Rule-based trade signal (bullish / bearish / neutral)

**Dashboard (Groww/Zerodha style)**
- Live market indices strip (NIFTY 50, SENSEX, BANK NIFTY)
- Portfolio snapshot (balance, value, P&L, return)
- Top Gainers / Top Losers / Most Active boards

**Admin panel** (for users with `is_admin = 1`; default `agrim` is admin)
- Overview stats: users, trades, open positions, traded value, cash in system
- Users: view all, edit balance inline, grant / revoke admin
- Leaderboard: ranked by net worth
- All Trades: recent trades across every user

## Project Structure

```
tradesim-mern/
├── server/          # Express REST API
│   ├── db.sql       # MySQL schema
│   └── src/
│       ├── index.js
│       ├── db.js
│       ├── services/market.js
│       ├── middleware/auth.js
│       └── routes/  # auth, market, trade, portfolio
└── client/          # React (Vite) frontend
    └── src/
        ├── pages/
        ├── components/
        ├── context/
        └── api/
```

## Getting Started

### 1. Database
Make sure MySQL is running, then create the schema:
```bash
mysql -u root -p < server/db.sql
```

### 2. Backend
```bash
cd server
cp .env.example .env      # set your MySQL user/password
npm install
npm start                 # runs on http://localhost:5000
```

### 3. Frontend
```bash
cd client
npm install
npm run dev               # runs on http://localhost:5173
```

The frontend proxies `/api` calls to the backend automatically (see `vite.config.js`).

### Demo login
```
username: agrim
password: 123
```

## API Overview

| Method | Endpoint                     | Description              |
| ------ | ---------------------------- | ------------------------ |
| POST   | `/api/auth/register`         | Create account           |
| POST   | `/api/auth/login`            | Login                    |
| GET    | `/api/market/search?q=`      | Search stocks            |
| GET    | `/api/market/quote/:symbol`  | Quote + chart + signal   |
| GET    | `/api/portfolio/dashboard`   | Dashboard summary        |
| GET    | `/api/portfolio/holdings`    | Holdings with live P&L   |
| GET    | `/api/portfolio/watchlist`   | Watchlist                |
| POST   | `/api/portfolio/watchlist`   | Toggle a stock           |
| POST   | `/api/trade/buy`             | Buy stock                |
| POST   | `/api/trade/sell`            | Sell stock               |
| GET    | `/api/market/board`          | Indices + gainers/losers/active |
| GET    | `/api/admin/stats`           | Admin overview (admin only) |
| GET    | `/api/admin/users`           | All users (admin only)   |
| PUT    | `/api/admin/users/:id/balance` | Edit balance (admin only) |
| GET    | `/api/admin/leaderboard`     | Net-worth ranking (admin only) |
| GET    | `/api/admin/trades`          | All trades (admin only)  |

## Notes
- Live data comes from public market APIs and works only during/after market hours with
  internet access.
- Authentication is kept simple (no JWT) — the logged-in user id is sent via an `x-user-id`
  header, matching the scope of the original project.
