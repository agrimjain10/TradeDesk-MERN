import { Router } from "express";
import {
  searchInstruments, getLiveQuote, getIntradaySeries, summarizeQuote,
  getTradeSignal, normalizeSymbol, getIndices, getMovers, hasBrokerToken,
} from "../services/market.js";

const router = Router();

// GET /api/market/search?q=adani  -> live suggestions
router.get("/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json([]);
  res.json(await searchInstruments(q));
});

// GET /api/market/board -> indices + gainers/losers/most-active for the dashboard
router.get("/board", async (req, res) => {
  const [indices, movers] = await Promise.all([getIndices(), getMovers()]);
  res.json({ ok: true, indices, ...movers, realtime: hasBrokerToken() });
});

// GET /api/market/quote/:symbol -> full stock page data (quote + chart + signal + depth)
router.get("/quote/:symbol", async (req, res) => {
  const symbol = normalizeSymbol(req.params.symbol);
  if (!symbol) return res.status(422).json({ ok: false, message: "Missing symbol" });

  const quote = await getLiveQuote(symbol, true);
  if (!quote) return res.status(404).json({ ok: false, message: "Live data unavailable" });

  res.json({
    ok: true,
    quote: summarizeQuote(quote, symbol),
    chart: await getIntradaySeries(symbol, quote),
    tradeSignal: getTradeSignal(quote),
    depth: quote.depth || null,
    depthSource: quote.depthSource || "simulated",
  });
});

export default router;
