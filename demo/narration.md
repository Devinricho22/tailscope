# TailScope Agent — demo narration (Aria, avocado_v2:MAI_01)
1. TailScope Agent is an autonomous analyst for Solana's long tail — built for the CoinGecko and Superteam Long Tail hackathon, AI Agents track.
2. Price screeners stop at market cap. But the long tail hides real traps: issuers who never revoked their mint authority can print new supply. A live freeze authority means they can freeze your wallet. And a small float can hide a huge unlock overhang.
3. The agent scans two hundred fifty Solana ecosystem tokens through the CoinGecko Analyst API, and isolates the long tail: market caps between one hundred thousand and fifty million dollars.
4. Then it verifies the smallest names on-chain. For each token it reads the Solana mint account directly: mint authority, freeze authority, and total supply versus circulating supply.
5. Every token gets a transparent risk score and a written analyst note. In the first run, five tokens still had a live mint authority. Two of them had both mint and freeze authority live. And one token carries a five point four times supply overhang.
6. The dashboard ranks all forty tracked tokens by risk, with sparklines, on-chain flag chips, a watchlist, and a live price re-check through CoinGecko's public API.
7. TailScope Agent. CoinGecko data, verified on Solana. The live demo and the open-source repo are linked in the description.
