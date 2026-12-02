# TailScope Agent — Long-Tail Solana Token Risk Scanner

An autonomous analyst agent for Solana's long tail, built for the
**CoinGecko × Superteam "Long Tail" Hackathon** (AI Agents track).

Most token screeners stop at price and market cap. The long tail is where
the real traps live: issuers who never revoked their **mint authority**
(they can print new supply), live **freeze authority** (they can freeze
your wallet), and huge **unlock overhangs** hiding behind a small float.
TailScope's agent checks all of that **on-chain**, for every run, and
writes a plain-language analyst note per token.

## What it does
1. **Scans** the Solana-ecosystem universe via the CoinGecko API
   (`/coins/markets`, category `solana-ecosystem`, 250 tokens).
2. **Isolates the long tail**: market cap $100K–$50M with real volume.
3. **Verifies on-chain** (Solana mainnet RPC, `getAccountInfo` on each
   mint): mint authority live or revoked, freeze authority live or
   revoked, total supply vs circulating supply (overhang).
4. **Scores risk 0–100** from transparent components (authority flags,
   overhang, volume/market-cap ratio, market-cap size, 7d volatility)
   and **writes an analyst note** explaining every flag.
5. Publishes `data/snapshot.json`, rendered by the static dashboard
   (`index.html`): sortable risk table, 7d sparklines, on-chain flag
   chips, token detail with the full note, a localStorage watchlist,
   and a keyless live price re-check against CoinGecko's public API.

## How the CoinGecko API is used
- **Analyst plan (Pro API)**, server-side in the agent only:
  `GET /coins/markets` (universe, prices, volume, 24h/7d change,
  sparklines, circulating supply) and `GET /coins/{id}` (Solana mint
  address from `platforms.solana`). The key travels in the
  `x-cg-pro-api-key` header and lives in an environment variable —
  never in this repo, never in the front end (a leaked key
  disqualifies the entry and gets revoked).
- **Public API**, browser-side, keyless: `GET /simple/price` for the
  "live price check" button in the token detail panel.
- Data attribution: CoinGecko is credited in the dashboard header,
  footer, and this README, as required.

## Solana usage
Read-only on-chain verification against Solana mainnet RPC: the agent
parses each enriched token's **mint account** (`getAccountInfo`,
jsonParsed) for mint/freeze authority and total supply, and links every
mint to its Solscan page from the dashboard.

## Setup
```bash
# 1. Get a CoinGecko API key (hackathon Analyst keys were issued to
#    registered builders; any Pro/Analyst key works)
cp .env.example .env   # then put your key in .env (project root)

# 2. Run the agent (Node 18+, no dependencies)
node agent/agent.js    # writes data/snapshot.json

# 3. Serve the dashboard
python3 -m http.server 8080   # then open http://localhost:8080
```

## Files
- `agent/agent.js` — the analyst agent (data pipeline + scoring + notes).
- `data/snapshot.json` — the agent's latest published snapshot.
- `index.html`, `app.js` — the dashboard (no build step).
- `.env.example` — key template. Real keys stay out of git.

*Risk scores are heuristic research output, not financial advice.*
