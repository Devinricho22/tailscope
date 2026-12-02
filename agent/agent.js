"use strict";
/* TailScope Agent — long-tail Solana token analyst.
   Pipeline: CoinGecko Analyst API (markets + coin detail) -> risk features
   -> Solana mainnet RPC (mint account: mint/freeze authority + supply)
   -> risk score + written analyst note -> snapshot.json
   The API key is read from the environment / ../../.env and is NEVER
   written into any output file.
   Note: getTokenLargestAccounts is hard-throttled on the public RPC, so
   holder concentration is replaced by two on-chain signals that are just
   as decisive for long-tail risk: live mint/freeze authority and the
   supply overhang (total on-chain supply vs circulating supply). */
const fs = require("fs");
const path = require("path");

function loadKey() {
  if (process.env.COINGECKO_API_KEY) return process.env.COINGECKO_API_KEY;
  const envPath = path.join(__dirname, "..", "..", ".env");
  if (fs.existsSync(envPath)) {
    const m = fs.readFileSync(envPath, "utf8").match(/COINGECKO_API_KEY=(\S+)/);
    if (m) return m[1];
  }
  throw new Error("COINGECKO_API_KEY not set (env or ../../.env)");
}
const KEY = loadKey();
const CG = "https://pro-api.coingecko.com/api/v3";
const RPC = "https://api.mainnet-beta.solana.com";

async function cg(p) {
  const r = await fetch(CG + p, { headers: { "x-cg-pro-api-key": KEY, accept: "application/json" } });
  if (!r.ok) throw new Error(`CoinGecko ${p} -> ${r.status}`);
  return r.json();
}
async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`RPC ${method}: ${j.error.message}`);
  return j.result;
}
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtUsd = (v) => v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${v.toFixed(0)}`;

function scoreToken(m, oc) {
  // Risk 0 (safest) .. 100 (riskiest), from transparent components.
  let risk = 0; const why = [];
  if (oc) {
    if (oc.mintAuthorityActive) { risk += 25; why.push("MINT AUTHORITY IS LIVE on-chain — the issuer can still print new supply"); }
    else why.push("mint authority revoked on-chain (supply is fixed)");
    if (oc.freezeAuthorityActive) { risk += 15; why.push("freeze authority is live — the issuer can freeze holder accounts"); }
    if (oc.supplyOverhang != null) {
      if (oc.supplyOverhang > 2) { risk += 12; why.push(`only ${(100 / oc.supplyOverhang).toFixed(0)}% of total supply circulates — large unlock overhang`); }
      else if (oc.supplyOverhang > 1.3) { risk += 6; why.push(`circulating supply is ${(100 / oc.supplyOverhang).toFixed(0)}% of total — some unlock overhang`); }
    }
  }
  const vm = m.total_volume / Math.max(1, m.market_cap);
  if (vm < 0.02) { risk += 22; why.push(`very thin trading: 24h volume is only ${(vm * 100).toFixed(1)}% of market cap`); }
  else if (vm > 1.5) { risk += 16; why.push(`volume is ${vm.toFixed(1)}x market cap in 24h — churn that often signals manipulation or a fleeting spike`); }
  else why.push(`24h volume/market-cap ratio ${(vm * 100).toFixed(0)}% looks tradeable`);
  if (m.market_cap < 1e6) { risk += 18; why.push(`micro market cap ${fmtUsd(m.market_cap)} — small orders move the price`); }
  else if (m.market_cap < 5e6) { risk += 9; why.push(`small market cap ${fmtUsd(m.market_cap)}`); }
  const ch7 = m.price_change_percentage_7d_in_currency || 0;
  if (Math.abs(ch7) > 120) { risk += 16; why.push(`extreme 7d move (${ch7.toFixed(0)}%) — high volatility regime`); }
  else if (Math.abs(ch7) > 50) { risk += 8; why.push(`large 7d move (${ch7.toFixed(0)}%)`); }
  return { risk: Math.round(clamp(risk, 2, 98)), why };
}

function note(m, s) {
  const ch24 = m.price_change_percentage_24h_in_currency ?? 0;
  const trend = ch24 > 8 ? "pushing higher" : ch24 < -8 ? "under selling pressure" : "moving sideways";
  const verdict = s.risk >= 65 ? "HIGH RISK — treat as speculative only" : s.risk >= 40 ? "ELEVATED RISK — position small and verify liquidity before any trade" : "MODERATE RISK for the long-tail class — still illiquid by large-cap standards";
  return `${m.name} (${m.symbol.toUpperCase()}) is ${trend} at $${m.current_price} with a ${fmtUsd(m.market_cap)} market cap and ${fmtUsd(m.total_volume)} traded in 24h. ` +
    `TailScope flags: ${s.why.join("; ")}. Verdict: ${verdict}.`;
}

async function main() {
  console.log("Fetching Solana-ecosystem markets from CoinGecko (Analyst)...");
  const mk = await cg("/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&sparkline=true&price_change_percentage=24h,7d");
  const tail = mk.filter((m) => m.market_cap >= 100_000 && m.market_cap <= 50_000_000 && m.total_volume > 5000);
  console.log(`Universe: ${mk.length} tokens; long-tail set (mcap $100K-$50M, vol>$5K): ${tail.length}`);
  const table = tail.slice(0, 40);
  // Enrich the 12 smallest-cap names with on-chain mint data (the true long tail).
  const enrich = [...table].sort((a, b) => a.market_cap - b.market_cap).slice(0, 12);
  const ocById = {};
  for (const m of enrich) {
    try {
      const detail = await cg(`/coins/${m.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`);
      const mint = detail.platforms && detail.platforms.solana;
      if (!mint) { console.log(`  ${m.symbol}: no Solana mint listed`); continue; }
      const acc = await rpc("getAccountInfo", [mint, { encoding: "jsonParsed" }]);
      const info = acc && acc.value && acc.value.data && acc.value.data.parsed && acc.value.data.parsed.info;
      if (!info) { console.log(`  ${m.symbol}: mint account not parseable`); continue; }
      const total = Number(info.supply) / Math.pow(10, info.decimals);
      const circ = m.circulating_supply || 0;
      ocById[m.id] = {
        mint,
        mintAuthorityActive: info.mintAuthority != null,
        freezeAuthorityActive: info.freezeAuthority != null,
        supplyOverhang: circ > 0 && total > 0 ? total / circ : null,
      };
      const oc = ocById[m.id];
      console.log(`  ${m.symbol}: mintAuth ${oc.mintAuthorityActive ? "LIVE" : "revoked"}, freezeAuth ${oc.freezeAuthorityActive ? "LIVE" : "revoked"}, overhang ${oc.supplyOverhang ? oc.supplyOverhang.toFixed(2) + "x" : "n/a"}`);
      await sleep(400);
    } catch (e) { console.log(`  ${m.symbol}: enrichment failed (${e.message})`); }
  }
  const tokens = table.map((m) => {
    const oc = ocById[m.id] ?? null;
    const s = scoreToken(m, oc);
    return {
      id: m.id, name: m.name, symbol: m.symbol.toUpperCase(), image: m.image,
      price: m.current_price, marketCap: m.market_cap, volume24h: m.total_volume,
      change24h: m.price_change_percentage_24h_in_currency ?? null,
      change7d: m.price_change_percentage_7d_in_currency ?? null,
      sparkline7d: m.sparkline_in_7d ? m.sparkline_in_7d.price : null,
      onchain: oc, risk: s.risk, note: note(m, s),
    };
  }).sort((a, b) => a.marketCap - b.marketCap);
  const snap = {
    generatedAt: new Date().toISOString(),
    source: "CoinGecko API (Analyst plan) + Solana mainnet RPC",
    universe: mk.length, tailCount: tail.length,
    tokens,
  };
  const out = path.join(__dirname, "..", "data", "snapshot.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(snap, null, 1));
  console.log(`Wrote ${out} — ${tokens.length} tokens, ${Object.keys(ocById).length} with on-chain mint data.`);
  const riskiest = [...tokens].sort((a, b) => b.risk - a.risk)[0];
  console.log(`Riskiest in set: ${riskiest.symbol} (risk ${riskiest.risk})`);
}

main().catch((e) => { console.error("AGENT FAILED:", e.message); process.exit(1); });
