"use strict";
/* TailScope dashboard — renders the agent's snapshot.json. No API key here:
   live price checks use CoinGecko's public endpoint (keyless). */
const $ = (s) => document.querySelector(s);
const fmtUsd = (v) => v == null ? "—" : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${v.toFixed(2)}`;
const fmtPx = (v) => { if (v == null) return "—"; if (v >= 1) return `$${v.toFixed(3)}`; if (v >= 0.01) return `$${v.toPrecision(3)}`; return "$" + v.toFixed(12).replace(/0+$/, "").replace(/\.$/, ""); };
const pct = (v) => v == null ? "—" : `<span class="${v >= 0 ? "up" : "dn"}">${v >= 0 ? "+" : ""}${v.toFixed(1)}%</span>`;
let SNAP = null, sortMode = "risk", watchOnly = false;
const watch = new Set(JSON.parse(localStorage.getItem("tailscope-watch") || "[]"));
function saveWatch() { localStorage.setItem("tailscope-watch", JSON.stringify([...watch])); }

function riskBadge(r) {
  const cls = r >= 60 ? "b-hi" : r >= 38 ? "b-md" : "b-lo";
  return `<span class="badge ${cls}">${r}</span>`;
}
function flags(t) {
  if (!t.onchain) return `<span class="chip">not yet verified</span>`;
  const out = [];
  if (t.onchain.mintAuthorityActive) out.push(`<span class="chip c-red">MINT AUTHORITY LIVE</span>`);
  else out.push(`<span class="chip c-grn">mint revoked</span>`);
  if (t.onchain.freezeAuthorityActive) out.push(`<span class="chip c-org">FREEZE LIVE</span>`);
  if (t.onchain.supplyOverhang != null && t.onchain.supplyOverhang >= 1.3) out.push(`<span class="chip c-org">overhang ${t.onchain.supplyOverhang.toFixed(1)}x</span>`);
  return out.join("");
}
function spark(cv, data) {
  if (!cv || !data || data.length < 2) return;
  const c = cv.getContext("2d"), w = cv.width, h = cv.height;
  const min = Math.min(...data), max = Math.max(...data), rng = (max - min) || 1;
  c.beginPath();
  data.forEach((v, i) => {
    const x = (i / (data.length - 1)) * (w - 4) + 2, y = h - 3 - ((v - min) / rng) * (h - 6);
    i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
  });
  c.strokeStyle = data[data.length - 1] >= data[0] ? "#2ee6a8" : "#ff4757";
  c.lineWidth = 1.6; c.stroke();
}
function render() {
  let list = [...SNAP.tokens];
  if (watchOnly) list = list.filter((t) => watch.has(t.id));
  list.sort((a, b) => sortMode === "risk" ? b.risk - a.risk : a.marketCap - b.marketCap);
  $("#rows").innerHTML = list.map((t) => `
    <tr data-id="${t.id}">
      <td><span class="tk"><img src="${t.image}" alt="" onerror="this.style.display='none'">${t.symbol} <small>${t.name}</small></span></td>
      <td>${fmtPx(t.price)}</td><td>${pct(t.change24h)}</td><td>${pct(t.change7d)}</td>
      <td>${fmtUsd(t.marketCap)}</td><td>${fmtUsd(t.volume24h)}</td>
      <td><canvas class="spark" width="96" height="26"></canvas></td>
      <td style="text-align:left">${flags(t)}</td><td>${riskBadge(t.risk)}</td>
    </tr>`).join("");
  document.querySelectorAll("#rows tr").forEach((tr, i) => {
    spark(tr.querySelector("canvas.spark"), list[i].sparkline7d);
    tr.addEventListener("click", () => showDetail(list[i]));
  });
  $("#wcount").textContent = watch.size ? `Watchlist: ${watch.size} token(s)` : "";
}
function showDetail(t) {
  const d = $("#detail");
  const inW = watch.has(t.id);
  const oc = t.onchain;
  d.style.display = "block";
  d.innerHTML = `
    <h2>${t.name} (${t.symbol}) — risk ${t.risk}/100 ${inW ? "· ★ watchlisted" : ""}</h2>
    <p class="note">${t.note}</p>
    <div class="facts">
      Price ${fmtPx(t.price)} · Market cap ${fmtUsd(t.marketCap)} · 24h volume ${fmtUsd(t.volume24h)}<br>
      ${oc ? `Mint: <a href="https://solscan.io/token/${oc.mint}" target="_blank" rel="noopener">${oc.mint}</a><br>
      On-chain (Solana mint account): mint authority <b>${oc.mintAuthorityActive ? "LIVE — issuer can print supply" : "revoked"}</b> ·
      freeze authority <b>${oc.freezeAuthorityActive ? "LIVE — issuer can freeze accounts" : "revoked"}</b> ·
      supply overhang <b>${oc.supplyOverhang != null && oc.supplyOverhang >= 0.5 ? oc.supplyOverhang.toFixed(2) + "x" : "n/a (multi-chain supply)"}</b>`
      : "On-chain mint verification: pending (agent enriches the 12 smallest names per run)."}
      <br><span id="live"></span>
    </div>
    <div style="margin-top:14px; display:flex; gap:10px;">
      <button id="wbtn">${inW ? "★ Remove from watchlist" : "☆ Add to watchlist"}</button>
      <button id="lbtn">↻ Live price check (CoinGecko public API)</button>
    </div>`;
  d.scrollIntoView({ behavior: "smooth", block: "nearest" });
  $("#wbtn").addEventListener("click", () => { inW ? watch.delete(t.id) : watch.add(t.id); saveWatch(); showDetail(t); render(); });
  $("#lbtn").addEventListener("click", async () => {
    const el = $("#live");
    el.textContent = "Checking live price…";
    try {
      const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${t.id}&vs_currencies=usd&include_24hr_change=true`);
      const j = await r.json();
      const p = j[t.id];
      el.innerHTML = `Live now: <b>${fmtPx(p.usd)}</b> (24h ${p.usd_24h_change.toFixed(1)}%) vs snapshot ${fmtPx(t.price)}.`;
    } catch (e) { el.textContent = "Live check failed (public API rate limit) — snapshot values stand."; }
  });
}
$("#sortRisk").addEventListener("click", () => { sortMode = "risk"; $("#sortRisk").classList.add("on"); $("#sortMcap").classList.remove("on"); render(); });
$("#sortMcap").addEventListener("click", () => { sortMode = "mcap"; $("#sortMcap").classList.add("on"); $("#sortRisk").classList.remove("on"); render(); });
$("#watchOnly").addEventListener("click", () => { watchOnly = !watchOnly; $("#watchOnly").classList.toggle("on", watchOnly); render(); });

fetch("data/snapshot.json").then((r) => r.json()).then((s) => {
  SNAP = s;
  $("#meta").textContent = `Snapshot generated ${new Date(s.generatedAt).toLocaleString()} · Universe scanned: ${s.universe} Solana-ecosystem tokens · Long-tail set: ${s.tailCount} · Shown: ${s.tokens.length} (12 smallest verified on-chain) · Source: ${s.source}`;
  render();
}).catch(() => { $("#meta").textContent = "Snapshot missing — run agent/agent.js first."; });
