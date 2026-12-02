from PIL import Image, ImageDraw, ImageFont
import textwrap, os

FD = "/usr/share/fonts/truetype/dejavu/"
def F(name, size): return ImageFont.truetype(FD + name, size)
BOLD, REG = "DejaVuSans-Bold.ttf", "DejaVuSans.ttf"
BG, PANEL, LINE = (7,8,13), (16,19,29), (35,40,66)
TXT, MUT, GRN, RED, ORG, PUR = (232,235,244), (139,148,167), (46,230,168), (255,71,87), (255,165,2), (153,69,255)
W, H = 1920, 1080
os.makedirs("frames", exist_ok=True)

def base():
    img = Image.new("RGB", (W, H), BG); return img, ImageDraw.Draw(img)
def center(d, y, text, font, fill):
    w = d.textlength(text, font=font); d.text(((W - w) / 2, y), text, font=font, fill=fill)
def card(d, x, y, w, h, outline=LINE):
    d.rounded_rectangle([x, y, x + w, y + h], 18, fill=PANEL, outline=outline, width=2)

# 1 — title
img, d = base()
center(d, 380, "TAILSCOPE AGENT", F(BOLD, 120), GRN)
center(d, 530, "An autonomous risk analyst for Solana's long tail", F(REG, 44), TXT)
center(d, 640, "CoinGecko x Superteam - Long Tail Hackathon - AI Agents track", F(REG, 34), MUT)
img.save("frames/f1.png")

# 2 — traps
img, d = base()
center(d, 120, "Price screens miss the real traps", F(BOLD, 62), TXT)
cards = [("MINT AUTHORITY", RED, "Still live? The issuer can print", "new supply at any time."),
         ("FREEZE AUTHORITY", ORG, "Still live? The issuer can freeze", "holder wallets - including yours."),
         ("SUPPLY OVERHANG", PUR, "Small float, huge total supply.", "Unlocks can crush the price.")]
for i, (t, c, l1, l2) in enumerate(cards):
    x = 110 + i * 580
    card(d, x, 320, 540, 380)
    d.text((x + 36, 360), t, font=F(BOLD, 37), fill=c)
    d.text((x + 36, 450), l1, font=F(REG, 31), fill=TXT)
    d.text((x + 36, 500), l2, font=F(REG, 31), fill=TXT)
center(d, 800, "TailScope checks all three - on-chain, for every run.", F(REG, 36), MUT)
img.save("frames/f2.png")

# 3 — pipeline
img, d = base()
center(d, 120, "How the agent works", F(BOLD, 62), TXT)
steps = [("1. SCAN", "CoinGecko Analyst API", "250 Solana-ecosystem tokens"),
         ("2. FILTER", "The long tail", "$100K - $50M market cap"),
         ("3. VERIFY", "Solana mainnet RPC", "mint account, read directly"),
         ("4. REPORT", "Risk score + note", "transparent components")]
for i, (t, a, b) in enumerate(steps):
    x = 90 + i * 445
    card(d, x, 330, 400, 300, outline=GRN if i == 2 else LINE)
    d.text((x + 30, 365), t, font=F(BOLD, 36), fill=GRN)
    d.text((x + 30, 445), a, font=F(BOLD, 27), fill=TXT)
    d.text((x + 30, 495), b, font=F(REG, 26), fill=MUT)
    if i < 3: d.text((x + 408, 440), ">", font=F(BOLD, 44), fill=MUT)
center(d, 730, "First run: 250 scanned - 95 in the long-tail set - 40 tracked - 12 verified on-chain", F(REG, 34), MUT)
img.save("frames/f3.png")

# 4 — findings
img, d = base()
center(d, 110, "First-run findings (live data)", F(BOLD, 62), TXT)
finds = [("5", "tokens with MINT", "AUTHORITY LIVE", RED), ("2", "with FREEZE", "AUTHORITY LIVE", ORG),
         ("5.4x", "worst supply overhang", "(BLESS)", PUR), ("62", "highest risk score", "(INTCX)", RED)]
for i, (n, a, b, c) in enumerate(finds):
    x = 90 + i * 445
    card(d, x, 320, 400, 340)
    tw = d.textlength(n, font=F(BOLD, 92)); d.text((x + (400 - tw) / 2, 350), n, font=F(BOLD, 92), fill=c)
    for j, line in enumerate((a, b)):
        tw = d.textlength(line, font=F(REG, 29)); d.text((x + (400 - tw) / 2, 500 + j * 42), line, font=F(REG, 29), fill=TXT)
img.save("frames/f4.png")

# 5 — table
img, d = base()
d.text((110, 90), "Risk leaderboard - snapshot of 3 Dec 2026", font=F(BOLD, 46), fill=TXT)
rows = [("INTCX", "Intel xStock", "$29.99M", "MINT LIVE + FREEZE LIVE", "62", RED),
        ("BLKGRWON", "Ondo High Growth by BlackRock", "$32.02M", "MINT LIVE + FREEZE LIVE", "62", RED),
        ("REKT", "Rekt", "$26.51M", "MINT AUTHORITY LIVE", "47", ORG),
        ("DEP", "DEAPCOIN", "$29.48M", "MINT AUTHORITY LIVE", "47", ORG),
        ("BIO", "Bio Protocol", "$31.67M", "MINT AUTHORITY LIVE", "25", GRN)]
y = 210
d.text((110, y), "TOKEN", font=F(BOLD, 26), fill=MUT); d.text((760, y), "MARKET CAP", font=F(BOLD, 26), fill=MUT)
d.text((1010, y), "ON-CHAIN FLAGS", font=F(BOLD, 26), fill=MUT); d.text((1700, y), "RISK", font=F(BOLD, 26), fill=MUT)
for sym, name, mc, fl, rk, c in rows:
    y += 92
    card(d, 90, y - 18, 1740, 76)
    d.text((110, y + 4), sym, font=F(BOLD, 30), fill=TXT)
    d.text((330, y + 8), name, font=F(REG, 26), fill=MUT)
    d.text((760, y + 4), mc, font=F(REG, 30), fill=TXT)
    d.text((1010, y + 8), fl, font=F(BOLD, 25), fill=c)
    d.text((1700, y + 2), rk, font=F(BOLD, 34), fill=c)
center(d, 830, "Full table of 40 tokens, sparklines and notes - in the live demo.", F(REG, 32), MUT)
img.save("frames/f5.png")

# 6 — INTCX note
img, d = base()
d.text((110, 90), "Analyst note - INTCX (risk 62/100)", font=F(BOLD, 46), fill=TXT)
note = ("Intel xStock (INTCX) is moving sideways at $60.16 with a $29.99M market cap and $270.1K traded in 24h. "
        "TailScope flags: MINT AUTHORITY IS LIVE on-chain - the issuer can still print new supply; freeze authority is live - "
        "the issuer can freeze holder accounts; very thin trading: 24h volume is only 0.9% of market cap. "
        "Verdict: ELEVATED RISK - position small and verify liquidity before any trade.")
y = 230
for line in textwrap.wrap(note, 62):
    d.text((110, y), line, font=F(REG, 37), fill=(201,206,222)); y += 54
d.text((110, y + 40), "Mint address links to Solscan from the dashboard - verify it yourself.", font=F(REG, 30), fill=MUT)
img.save("frames/f6.png")

# 7 — closing
img, d = base()
center(d, 360, "CoinGecko data. Verified on Solana.", F(BOLD, 64), TXT)
center(d, 500, "Live demo:  devinricho22.github.io/tailscope", F(REG, 40), GRN)
center(d, 580, "Code:  github.com/Devinricho22/tailscope", F(REG, 40), GRN)
center(d, 700, "TailScope Agent - Long Tail Hackathon, AI Agents track", F(REG, 32), MUT)
img.save("frames/f7.png")
print("7 frames rendered")
