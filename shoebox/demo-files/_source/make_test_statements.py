"""Makes two made-up bank statements for the bank statement test: Marcus Reed (PDF with balances) and
Sarah Collins (CSV export, no balances). Payments line up with the demo invoices, plus a few with no
invoice and some money in. Run: python3 make_test_statements.py  (writes ../marcus-bank/ and ../sarah-bank/)"""
import os, subprocess, csv
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
os.makedirs(f"{ROOT}/marcus-bank", exist_ok=True); os.makedirs(f"{ROOT}/sarah-bank", exist_ok=True)

# Marcus: Springfield Community Bank, USD, November 2026
opening = 3250.00
M = [("2026-11-04", "SHELL OIL 57442 SPRINGFIELD IL", "Card purchase", -64.80),
     ("2026-11-12", "HARBOR FUEL CO", "ACH payment inv HF-117350", -461.58),
     ("2026-11-14", "AMAZON LOGISTICS PAYMENT", "Delivery services Oct", 5420.00),
     ("2026-11-15", "CANAL PRINT SHOP", "Card purchase", -66.99),
     ("2026-11-18", "WESTWAY INSURANCE AGENCY", "Policy POL-88204 Nov", -340.06),
     ("2026-11-20", "NORTHSIDE TYRES LLC", "Check 2217", -318.00),
     ("2026-11-22", "AUTOZONE #4417", "Card purchase", -129.99),
     ("2026-11-28", "HARBOR FUEL CO", "ACH payment inv HF-118204", -412.35)]
bal = opening; rows = ""
for d, who, what, amt in M:
    bal = round(bal + amt, 2)
    rows += f"<tr><td>{d[5:7]}/{d[8:10]}</td><td>{who}<br><span class=s>{what}</span></td><td class=r>{'' if amt > 0 else f'{-amt:,.2f}'}</td><td class=r>{f'{amt:,.2f}' if amt > 0 else ''}</td><td class=r>{bal:,.2f}</td></tr>"
html = f"""<!doctype html><meta charset=utf-8><title>Statement (sample)</title><style>@page{{size:Letter;margin:0.6in}}body{{font-family:Arial,sans-serif;font-size:10pt;color:#222}}
h1{{font-size:15pt;color:#0f4c81;margin:0}}table{{width:100%;border-collapse:collapse;margin-top:12px}}th{{background:#0f4c81;color:#fff;padding:5px;text-align:left;font-size:9pt}}td{{padding:5px;border-bottom:1px solid #ddd;vertical-align:top}}.r{{text-align:right}}.s{{color:#666;font-size:8.5pt}}.box{{display:flex;gap:30px;margin-top:10px}}</style>
<div style="display:flex;justify-content:space-between"><div><h1>Springfield Community Bank</h1>300 S 5th St, Springfield IL 62701 · (217) 555-0100</div><div style="text-align:right"><b>Business Checking Statement</b><br>Statement period 11/01/2026 – 11/30/2026</div></div>
<p>REED DELIVERIES · Marcus Reed · 18 Depot Road, Springfield IL 62702<br>Account number ******2093</p>
<div class=box><div>Beginning balance <b>${opening:,.2f}</b></div><div>Ending balance <b>${bal:,.2f}</b></div></div>
<table><tr><th>Date</th><th>Description</th><th class=r>Withdrawals</th><th class=r>Deposits</th><th class=r>Balance</th></tr>{rows}</table>
<p class=s>Sample statement for a software demo. Not a real bank or account.</p>"""
p = f"{HERE}/marcus-statement.html"; open(p, "w").write(html)
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={HERE}/.chrome",
                f"--print-to-pdf={ROOT}/marcus-bank/Statement_Nov2026_2093.pdf", "file://" + p], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
print("marcus closing", bal)

# Sarah: CSV export, USD, no balances
S = [("11/03/2026", "SQUARE DEPOSIT", "Card sales 10/27-11/02", "4250.00"),
     ("11/10/2026", "BACKEREIBEDARF MUELLER GMBH", "INTL WIRE EUR 1422.26 RE-2026-11184", "-1553.18"),
     ("11/19/2026", "SPRINGFIELD ELECTRIC CO", "Utility autopay", "-212.33"),
     ("11/21/2026", "KAFFEGROSSISTEN AB STOCKHOLM", "Card purchase SEK 1485.47", "-140.22"),
     ("11/22/2026", "THAMES CATERING SUPPLIES", "INTL WIRE GBP 275.98", "-351.10"),
     ("11/24/2026", "AMAZON MKTPLACE PMTS", "Card purchase", "-86.40"),
     ("11/25/2026", "VAN DIJK VERPAKKINGEN BV", "INTL CREDIT EUR 300.69 CN-26-0412", "328.40"),
     ("11/27/2026", "GREENLEAF WHOLESALE FOODS", "ACH payment BRB-104", "-864.21"),
     ("11/28/2026", "MIDWEST RESTAURANT SUPPLY CO", "Check 1042", "-2824.20"),
     ("11/30/2026", "SQUARE DEPOSIT", "Card sales 11/24-11/30", "3980.55")]
with open(f"{ROOT}/sarah-bank/transactions_2026-11.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["Posting Date", "Payee", "Memo", "Amount (USD)"])
    for r in S: w.writerow(r)
import shutil; shutil.rmtree(f"{HERE}/.chrome", ignore_errors=True)
print("written")
