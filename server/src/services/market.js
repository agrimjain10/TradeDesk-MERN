// Live market data service.
// Prices: Upstox (real-time, if UPSTOX_ACCESS_TOKEN set) -> Yahoo Finance fallback.
// Search: NSE autocomplete. Movers/indices: NSE public endpoints with Yahoo fallback.
// Node 18+ has global fetch.

const UPSTOX_TOKEN = process.env.UPSTOX_ACCESS_TOKEN || "";

const quoteCache = new Map();   // symbol -> { fetchedAt, quote }
const listCache = new Map();    // key -> { fetchedAt, data }
const CACHE_MS = 15 * 1000;
const LIST_CACHE_MS = 30 * 1000;

const ALIASES = {
  ADANIPOWER: "ADANIPOWER", ADANIENT: "ADANIENT", ADANIPORTS: "ADANIPORTS", ADANIGREEN: "ADANIGREEN",
  BHARTIAIRTEL: "BHARTIARTL", HDFCBANK: "HDFCBANK", ICICIBANK: "ICICIBANK",
  INFOSYS: "INFY", INFY: "INFY", ITC: "ITC", RELIANCE: "RELIANCE",
  SBI: "SBIN", SBIN: "SBIN", TATAMOTORS: "TATAMOTORS", TCS: "TCS", WIPRO: "WIPRO",
};

// Symbols used to build the dashboard "movers" board (NIFTY-50 heavyweights).
const UNIVERSE = [
  "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "SBIN", "BHARTIARTL",
  "ITC", "LT", "KOTAKBANK", "AXISBANK", "WIPRO", "TATAMOTORS", "MARUTI",
  "SUNPHARMA", "TITAN", "ULTRACEMCO", "BAJFINANCE", "HCLTECH", "ASIANPAINT",
];

const INDICES = [
  { key: "^NSEI", label: "NIFTY 50" },
  { key: "^BSESN", label: "SENSEX" },
  { key: "^NSEBANK", label: "BANK NIFTY" },
];

export function normalizeSymbol(value) {
  if (!value) return "";
  let s = String(value).toUpperCase().trim();
  s = s.replace(/NSE:|BSE:|\.NS|\.BO/g, "");
  if (s === "^NSEI") return "NIFTY 50";
  if (s === "^NSEBANK") return "NIFTY BANK";
  if (s === "^BSESN" || s === "SENSEX") return "SENSEX";
  return s;
}

function companyKey(value) {
  return String(value).toUpperCase().replace(/[^A-Z0-9]+/g, "");
}

function resolveEquitySymbol(value) {
  const sym = normalizeSymbol(value);
  if (ALIASES[sym]) return ALIASES[sym];
  const key = companyKey(value);
  if (ALIASES[key]) return ALIASES[key];
  return sym;
}

async function getJson(url, headers = {}) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", ...headers },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ---------- Upstox (real-time, optional) ----------
async function upstoxQuote(symbol) {
  if (!UPSTOX_TOKEN) return null;
  const clean = resolveEquitySymbol(symbol);
  const instrumentKey = "NSE_EQ|" + clean; // simplified; real key mapping may differ per instrument
  const url =
    "https://api.upstox.com/v2/market-quote/quotes?instrument_key=" +
    encodeURIComponent("NSE_EQ:" + clean);
  const json = await getJson(url, {
    Accept: "application/json",
    Authorization: "Bearer " + UPSTOX_TOKEN,
  });
  const data = json?.data;
  if (!data) return null;
  const row = Object.values(data)[0];
  if (!row?.last_price) return null;
  const depthRaw = row.depth || {};
  return {
    symbol: clean, name: clean, exchange: "NSE",
    last_price: Number(row.last_price),
    ohlc: {
      open: Number(row.ohlc?.open || 0), high: Number(row.ohlc?.high || 0),
      low: Number(row.ohlc?.low || 0), close: Number(row.ohlc?.close || 0),
    },
    volume: Number(row.volume || 0),
    change_percent: row.net_change && row.ohlc?.close
      ? (Number(row.net_change) / Number(row.ohlc.close)) * 100 : 0,
    depth: normalizeDepth(depthRaw.buy, depthRaw.sell),
    depthSource: "upstox",
  };
}

// ---------- Yahoo Finance (real prices, default) ----------
async function yahooQuote(symbol) {
  const clean = normalizeSymbol(symbol);
  if (!clean) return null;
  const suffix = symbol.startsWith("^") ? "" : ".NS";
  const ysym = symbol.startsWith("^") ? symbol : clean + suffix;
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(ysym) + "?range=1d&interval=1m";
  const json = await getJson(url);
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta) return null;
  const last = Number(meta.regularMarketPrice || 0);
  if (last <= 0) return null;
  const close = Number(meta.chartPreviousClose || meta.previousClose || 0);
  const changePercent = close > 0 ? ((last - close) / close) * 100 : 0;
  return {
    symbol: clean,
    name: meta.longName || meta.shortName || clean,
    exchange: "NSE",
    last_price: last,
    ohlc: {
      open: Number(meta.regularMarketOpen || meta.open || 0),
      high: Number(meta.regularMarketDayHigh || meta.dayHigh || 0),
      low: Number(meta.regularMarketDayLow || meta.dayLow || 0),
      close,
    },
    volume: Number(meta.regularMarketVolume || 0),
    change_percent: changePercent,
    depth: simulateDepth(last),
    depthSource: "simulated",
  };
}

async function yahooIntraday(symbol, range = "1d", interval = "5m") {
  const clean = normalizeSymbol(symbol);
  if (!clean) return null;
  const ysym = symbol.startsWith("^") ? symbol : clean + ".NS";
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(ysym) +
    `?range=${range}&interval=${interval}&includePrePost=false`;
  const json = await getJson(url);
  const result = json?.chart?.result?.[0];
  const timestamps = result?.timestamp;
  const q = result?.indicators?.quote?.[0];
  if (!Array.isArray(timestamps) || !q) return null;

  const labels = [], prices = [];
  let lastValid = 0;
  timestamps.forEach((ts, i) => {
    let close = Number(q.close?.[i] || 0);
    if (close <= 0) close = lastValid > 0 ? lastValid : 0;
    if (close <= 0) return;
    const d = new Date(ts * 1000);
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mm = String(d.getUTCMinutes()).padStart(2, "0");
    labels.push(`${hh}:${mm}`);
    prices.push(Number(close.toFixed(2)));
    lastValid = close;
  });
  if (prices.length < 2) return null;
  return { labels, prices };
}

// ---------- Depth helpers ----------
function normalizeDepth(buy, sell) {
  const b = (buy || []).slice(0, 5).map((x) => ({ price: Number(x.price || 0), qty: Number(x.quantity || x.qty || 0) }));
  const s = (sell || []).slice(0, 5).map((x) => ({ price: Number(x.price || 0), qty: Number(x.quantity || x.qty || 0) }));
  const totalBuy = b.reduce((a, x) => a + x.qty, 0);
  const totalSell = s.reduce((a, x) => a + x.qty, 0);
  return { buy: b, sell: s, totalBuy, totalSell };
}

// Realistic 5-level order book around last price (used when no broker token).
function simulateDepth(last) {
  const tick = Math.max(0.05, Math.round(last * 0.0005 * 20) / 20);
  const buy = [], sell = [];
  let tb = 0, ts = 0;
  for (let i = 0; i < 5; i++) {
    const bq = Math.round(200 + Math.random() * 1800);
    const sq = Math.round(200 + Math.random() * 1800);
    buy.push({ price: Number((last - tick * (i + 1)).toFixed(2)), qty: bq });
    sell.push({ price: Number((last + tick * (i + 1)).toFixed(2)), qty: sq });
    tb += bq; ts += sq;
  }
  return { buy, sell, totalBuy: tb, totalSell: ts };
}

// ---------- NSE search ----------
export async function searchInstruments(query) {
  if (!query) return [];
  const json = await getJson(
    "https://www.nseindia.com/api/search/autocomplete?q=" + encodeURIComponent(query),
    { Referer: "https://www.nseindia.com/", Accept: "application/json" }
  );
  const symbols = json?.symbols;
  if (!Array.isArray(symbols)) {
    // Fallback: filter our known universe by prefix so search still works offline.
    const q = query.toUpperCase().trim();
    const hits = UNIVERSE.filter((s) => s.includes(q)).slice(0, 10)
      .map((s) => ({ symbol: s, name: s, exchange: "NSE" }));
    if (hits.length) return hits;
    return [{ symbol: q, name: q, exchange: "NSE" }];
  }
  return symbols
    .filter((it) => it.result_type === "symbol" && it.result_sub_type === "equity" && it.symbol)
    .slice(0, 12)
    .map((it) => ({
      symbol: String(it.symbol).toUpperCase(),
      name: it.symbol_info || it.symbol,
      exchange: "NSE",
    }));
}

// ---------- Public quote (with cache + source priority) ----------
export async function getLiveQuote(instrumentKey, forceRefresh = false) {
  if (!instrumentKey) return null;
  const cacheKey = String(instrumentKey).toUpperCase().trim();
  if (!forceRefresh) {
    const cached = quoteCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_MS) return cached.quote;
  }
  const symbol = resolveEquitySymbol(instrumentKey);
  let quote = await upstoxQuote(symbol);
  if (!quote) quote = await yahooQuote(symbol);
  quoteCache.set(cacheKey, { fetchedAt: Date.now(), quote });
  return quote;
}

export async function getIntradaySeries(symbol, liveQuote = null) {
  const series = await yahooIntraday(symbol);
  if (series && series.prices.length >= 2) {
    if (liveQuote?.last_price > 0) {
      series.prices[series.prices.length - 1] = Number(liveQuote.last_price.toFixed(2));
    }
    return series;
  }
  if (liveQuote?.last_price > 0) {
    const close = liveQuote.ohlc?.close || liveQuote.last_price;
    return { labels: ["Prev", "Now"], prices: [close, liveQuote.last_price] };
  }
  return { labels: [], prices: [] };
}

export function summarizeQuote(quote, fallbackSymbol = "") {
  if (!quote) {
    return { symbol: fallbackSymbol, name: fallbackSymbol, lastPrice: 0, changePercent: 0,
      open: 0, high: 0, low: 0, close: 0, volume: 0 };
  }
  return {
    symbol: fallbackSymbol || quote.symbol || "",
    name: quote.name || fallbackSymbol,
    lastPrice: Number(quote.last_price || 0),
    changePercent: Number(quote.change_percent || 0),
    open: Number(quote.ohlc?.open || 0),
    high: Number(quote.ohlc?.high || 0),
    low: Number(quote.ohlc?.low || 0),
    close: Number(quote.ohlc?.close || 0),
    volume: Number(quote.volume || 0),
  };
}

export function getTradeSignal(quote) {
  const s = summarizeQuote(quote);
  if (s.lastPrice <= 0)
    return { tone: "neutral", title: "Wait for data", text: "Quote data is missing right now." };
  const range = Math.max(s.high - s.low, 0.01);
  const pos = (s.lastPrice - s.low) / range;
  if (s.changePercent >= 1 && s.lastPrice >= s.open && pos > 0.72)
    return { tone: "bullish", title: "Breakout pressure", text: "Trading near the session high with buyers in control." };
  if (s.changePercent <= -1 && s.lastPrice <= s.open && pos < 0.3)
    return { tone: "bearish", title: "Supply in control", text: "Pinned near the lower end of the day range." };
  if (pos >= 0.45 && pos <= 0.6)
    return { tone: "neutral", title: "Range-bound", text: "Trading around the middle of its range." };
  if (s.lastPrice > s.open)
    return { tone: "bullish", title: "Buyers defending dips", text: "Holding above the open." };
  return { tone: "bearish", title: "Sellers active", text: "Price remains below the open." };
}

// ---------- Market board: indices + movers ----------
export async function getIndices() {
  const cached = listCache.get("indices");
  if (cached && Date.now() - cached.fetchedAt < LIST_CACHE_MS) return cached.data;
  const out = [];
  for (const idx of INDICES) {
    const q = await yahooQuote(idx.key);
    out.push({
      label: idx.label,
      last: q ? q.last_price : 0,
      changePct: q ? q.change_percent : 0,
    });
  }
  listCache.set("indices", { fetchedAt: Date.now(), data: out });
  return out;
}

// Fetch the universe once, then derive gainers / losers / most-active.
export async function getMovers() {
  const cached = listCache.get("movers");
  if (cached && Date.now() - cached.fetchedAt < LIST_CACHE_MS) return cached.data;

  const quotes = [];
  // fetch in small batches to be gentle
  for (const sym of UNIVERSE) {
    const q = await yahooQuote(sym);
    if (q && q.last_price > 0) {
      quotes.push({
        symbol: sym,
        name: q.name || sym,
        price: q.last_price,
        changePct: q.change_percent,
        volume: q.volume,
      });
    }
  }

  const byChangeDesc = [...quotes].sort((a, b) => b.changePct - a.changePct);
  const byVolume = [...quotes].sort((a, b) => b.volume - a.volume);

  const data = {
    gainers: byChangeDesc.slice(0, 5),
    losers: byChangeDesc.slice(-5).reverse(),
    mostActive: byVolume.slice(0, 5),
  };
  listCache.set("movers", { fetchedAt: Date.now(), data });
  return data;
}

export const hasBrokerToken = () => Boolean(UPSTOX_TOKEN);
