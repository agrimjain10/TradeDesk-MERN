import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client.js";

export default function SearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  // debounce the search call
  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) { setResults([]); return; }
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get("/market/search", { params: { q } });
        setResults(data.slice(0, 8));
        setOpen(true);
        setActive(-1);
      } catch { setResults([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  // close on outside click
  useEffect(() => {
    const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const pick = (symbol) => {
    setQuery(""); setResults([]); setOpen(false);
    navigate(`/stock/${encodeURIComponent(symbol)}`);
  };

  const onKey = (e) => {
    if (!open || results.length === 0) {
      if (e.key === "Enter" && query.trim()) pick(query.trim().toUpperCase());
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const r = active >= 0 ? results[active] : results[0];
      if (r) pick(r.symbol);
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="searchbox" ref={boxRef}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        onKeyDown={onKey}
        placeholder="Search stocks — try ADANI, TCS, INFY"
      />
      {open && results.length > 0 && (
        <ul className="search-dropdown">
          {results.map((r, i) => (
            <li
              key={r.symbol}
              className={i === active ? "active" : ""}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(r.symbol); }}
            >
              <span className="sd-symbol">{r.symbol}</span>
              <span className="sd-name">{r.name}</span>
              <span className="sd-exch">{r.exchange}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
